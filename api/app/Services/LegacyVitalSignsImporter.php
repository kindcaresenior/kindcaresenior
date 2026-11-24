<?php

namespace App\Services;

use App\Http\Requests\Rules\VitalSignRules;
use App\Models\NursingNote;
use App\Models\VitalSign;
use App\Support\LegacyVitalSignsParser;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Imports one legacy `[SINAIS_VITAIS]` block into `vital_signs`.
 *
 * Each note runs in its own transaction: the note is locked, then
 * everything is revalidated before inserting. The note text is never changed
 * and no audit event is dispatched (the notes are already audited).
 */
class LegacyVitalSignsImporter
{
    public const IMPORTED = 'imported';

    public const SKIPPED = 'skipped';

    public const FAILED = 'failed';

    /**
     * @return array{status: string, reason: ?string, resident_id: ?int, values: array<string, mixed>, errors: list<string>}
     */
    public function importNote(int $noteId, bool $dryRun = false): array
    {
        return DB::transaction(function () use ($noteId, $dryRun) {
            $note = NursingNote::query()->whereKey($noteId)->lockForUpdate()->first();
            if ($note === null) {
                return $this->result(self::SKIPPED, 'note_deleted');
            }

            if (VitalSign::withTrashed()->where('nursing_note_id', $note->id)->exists()) {
                return $this->result(self::SKIPPED, 'already_has_row', $note);
            }

            if (! LegacyVitalSignsParser::hasBlock($note->note)) {
                return $this->result(self::SKIPPED, 'no_block', $note);
            }

            $parsed = LegacyVitalSignsParser::parse($note->note);
            $values = $parsed['values'];
            $errors = $parsed['errors'];

            if ($errors === [] && $values === []) {
                return $this->result(self::SKIPPED, 'empty_block', $note);
            }

            if ($errors === []) {
                $errors = $this->plausibilityErrors($values);
            }
            if ($errors !== []) {
                return $this->result(self::FAILED, $errors[0], $note, $values, $errors);
            }

            if (! $dryRun) {
                try {
                    DB::transaction(fn () => VitalSign::create(
                        array_merge(array_fill_keys(VitalSignRules::FIELDS, null), $values) + [
                            'resident_id' => $note->resident_id,
                            'nursing_note_id' => $note->id,
                            'recorded_by' => $note->author_id,
                            'measured_at' => $note->recorded_at,
                        ]
                    ));
                } catch (UniqueConstraintViolationException) {
                    return $this->result(self::SKIPPED, 'already_has_row', $note, $values);
                }
            }

            return $this->result(self::IMPORTED, null, $note, $values);
        });
    }

    /**
     * @param  array<string, mixed>  $values
     * @return list<string>
     */
    private function plausibilityErrors(array $values): array
    {
        $validator = Validator::make(['vital_signs' => $values], VitalSignRules::rules());
        if (! $validator->fails()) {
            return [];
        }

        $errors = [];
        foreach ($validator->failed() as $path => $rules) {
            $field = substr($path, strlen('vital_signs.'));
            foreach (array_keys($rules) as $rule) {
                $errors[] = match ($rule) {
                    'Between' => 'out_of_range:'.$field,
                    'Lt' => 'diastolic_not_lower',
                    'RequiredWith' => 'pressure_incomplete',
                    default => 'invalid_format:'.$field,
                };
            }
        }

        return array_values(array_unique($errors));
    }

    /**
     * @param  array<string, mixed>  $values
     * @param  list<string>  $errors
     * @return array{status: string, reason: ?string, resident_id: ?int, values: array<string, mixed>, errors: list<string>}
     */
    private function result(string $status, ?string $reason, ?NursingNote $note = null, array $values = [], array $errors = []): array
    {
        return [
            'status' => $status,
            'reason' => $reason,
            'resident_id' => $note?->resident_id,
            'values' => $values,
            'errors' => $errors,
        ];
    }
}
