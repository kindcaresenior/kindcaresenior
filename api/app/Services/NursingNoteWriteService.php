<?php

namespace App\Services;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Requests\Rules\VitalSignRules;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Models\VitalSign;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Writes nursing notes together with their structured vital signs.
 *
 * Lock order is always the note first, then its vital sign row. Audit events
 * are dispatched after commit so a rollback never leaves an audit trail for a
 * row that does not exist.
 */
class NursingNoteWriteService
{
    /**
     * @param  array<string, mixed>  $data  Validated request data.
     */
    public function create(Resident $resident, User $user, array $data): NursingNote
    {
        return DB::transaction(function () use ($resident, $user, $data) {
            $note = $resident->nursingNotes()->create([
                'author_id' => $user->id,
                'note' => $data['note'],
                'shift' => $data['shift'],
                'recorded_at' => $data['recorded_at'],
            ]);

            DB::afterCommit(function () use ($note, $resident, $user) {
                RecordModified::dispatch(NursingNote::class, $note->id, $resident->id, $user->id, 'create');
                RecordAccessed::dispatch(NursingNote::class, $note->id, $resident->id, $user->id, 'create');
            });

            $values = $this->extractValues($data['vital_signs'] ?? null);
            if ($values !== null) {
                $vital = VitalSign::create($values + [
                    'resident_id' => $resident->id,
                    'nursing_note_id' => $note->id,
                    'recorded_by' => $user->id,
                    'measured_at' => $note->recorded_at,
                ]);
                $this->auditVital($vital, $resident, $user, 'create');
            }

            return $this->withRelations($note);
        });
    }

    /**
     * Updates a note and its vital signs.
     *
     * - `vital_signs` key absent: measurements are untouched (only
     *   `measured_at` follows a changed `recorded_at`).
     * - `vital_signs` with values: the row is created, or updated/restored,
     *   and REPLACED AS A WHOLE: any field omitted or null inside the object
     *   becomes null in the column.
     * - `vital_signs` null, `[]` or all-null: the row is soft deleted.
     *
     * @param  array<string, mixed>  $data  Validated request data.
     */
    public function update(Resident $resident, NursingNote $routeNote, User $user, array $data): NursingNote
    {
        return DB::transaction(function () use ($resident, $routeNote, $user, $data) {
            $note = $this->lockNote($resident, $routeNote->id);

            $note->update(Arr::only($data, ['note', 'shift', 'recorded_at']));

            DB::afterCommit(fn () => RecordModified::dispatch(NursingNote::class, $note->id, $resident->id, $user->id, 'update'));

            $vital = $this->lockVital($note->id);

            if (array_key_exists('vital_signs', $data)) {
                $values = $this->extractValues($data['vital_signs']);

                if ($values === null) {
                    if ($vital !== null && ! $vital->trashed()) {
                        $vital->delete();
                        $this->auditVital($vital, $resident, $user, 'delete');
                    }
                } else {
                    $this->upsertVital($resident, $note, $vital, $values, $user);
                }
            } elseif ($vital !== null && ! $vital->trashed() && $note->wasChanged('recorded_at')) {
                $vital->update(['measured_at' => $note->recorded_at]);
                $this->auditVital($vital, $resident, $user, 'update');
            }

            return $this->withRelations($note);
        });
    }

    public function delete(Resident $resident, NursingNote $routeNote, User $user): void
    {
        DB::transaction(function () use ($resident, $routeNote, $user) {
            $note = $this->lockNote($resident, $routeNote->id);
            $vital = $this->lockVital($note->id);

            $note->delete();
            DB::afterCommit(fn () => RecordModified::dispatch(NursingNote::class, $note->id, $resident->id, $user->id, 'delete'));

            if ($vital !== null && ! $vital->trashed()) {
                $vital->delete();
                $this->auditVital($vital, $resident, $user, 'delete');
            }
        });
    }

    /**
     * @param  array<string, mixed>  $values
     */
    private function upsertVital(Resident $resident, NursingNote $note, ?VitalSign $vital, array $values, User $user): void
    {
        $attributes = $values + [
            'recorded_by' => $user->id,
            'measured_at' => $note->recorded_at,
        ];

        if ($vital === null) {
            try {
                // Savepoint so a unique violation does not poison the outer transaction.
                $created = DB::transaction(fn () => VitalSign::create($attributes + [
                    'resident_id' => $resident->id,
                    'nursing_note_id' => $note->id,
                ]));
                $this->auditVital($created, $resident, $user, 'create');

                return;
            } catch (UniqueConstraintViolationException) {
                // Someone else inserted the row meanwhile: re-read it locked and update it.
                $vital = $this->lockVital($note->id);
                if ($vital === null) {
                    throw new \RuntimeException('Vital sign row vanished after a unique violation.');
                }
            }
        }

        $wasTrashed = $vital->trashed();
        if (! $wasTrashed) {
            // Same measurement sent again (e.g. only the note text was edited):
            // keep the original author; only follow a changed recorded_at.
            $vital->fill($values);
            if (! $vital->isDirty()) {
                $vital->measured_at = $note->recorded_at;
                if ($vital->isDirty('measured_at')) {
                    $vital->save();
                    $this->auditVital($vital, $resident, $user, 'update');
                }

                return;
            }
        }

        if ($wasTrashed) {
            $vital->restore();
        }
        $vital->update($attributes);
        $this->auditVital($vital, $resident, $user, $wasTrashed ? 'create' : 'update');
    }

    private function lockNote(Resident $resident, int $noteId): NursingNote
    {
        $note = NursingNote::query()->whereKey($noteId)->lockForUpdate()->first();
        abort_if($note === null || $note->resident_id !== $resident->id, 404);

        return $note;
    }

    private function lockVital(int $noteId): ?VitalSign
    {
        return VitalSign::withTrashed()->where('nursing_note_id', $noteId)->lockForUpdate()->first();
    }

    /**
     * Keeps only the known fields. Returns null when nothing is filled, which
     * means "no measurement" (absent, null, [] and all-null are the same).
     *
     * @return array<string, mixed>|null
     */
    private function extractValues(mixed $vitalSigns): ?array
    {
        if (! is_array($vitalSigns)) {
            return null;
        }

        $values = Arr::only($vitalSigns, VitalSignRules::FIELDS);
        if (count(array_filter($values, fn ($value) => $value !== null)) === 0) {
            return null;
        }

        return array_merge(array_fill_keys(VitalSignRules::FIELDS, null), $values);
    }

    private function auditVital(VitalSign $vital, Resident $resident, User $user, string $action): void
    {
        DB::afterCommit(fn () => RecordModified::dispatch(VitalSign::class, $vital->id, $resident->id, $user->id, $action));
    }

    private function withRelations(NursingNote $note): NursingNote
    {
        return $note->load(['author', 'vitalSign' => fn ($query) => $query->withTrashed()]);
    }
}
