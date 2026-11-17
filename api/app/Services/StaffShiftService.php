<?php

namespace App\Services;

use App\Enums\ShiftBlockType;
use App\Models\StaffShift;
use App\Models\User;
use App\Support\StaffShiftOverlap;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StaffShiftService
{
    private const BLOCK_FIELDS = [
        'day_of_week', 'start_time', 'end_time', 'block_type', 'is_active', 'notes',
    ];

    /**
     * Writes for one employee are serialized by a row lock on that employee,
     * and the overlap check runs inside it: two concurrent requests can no
     * longer both validate against the same grid and save conflicting blocks.
     *
     * @param  array<string, mixed>  $data  validated payload
     *
     * @throws ValidationException when the block overlaps another one
     */
    public function create(User $actor, array $data): StaffShift
    {
        return DB::transaction(function () use ($actor, $data) {
            $employee = $this->lockEmployee((int) $data['user_id'], $actor->facility_id);

            $this->assertNoConflict($data, $this->activeBlocks($employee));

            return StaffShift::create([
                ...$this->blockAttributes($data),
                // Never taken from the payload.
                'facility_id' => $actor->facility_id,
                'user_id' => $employee->id,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data  validated payload
     *
     * @throws ValidationException when the result overlaps another block
     */
    public function update(StaffShift $shift, array $data): StaffShift
    {
        return DB::transaction(function () use ($shift, $data) {
            $this->lockEmployee($shift->user_id, $shift->facility_id);

            // Re-read under the lock: it may have changed since route binding.
            $shift = StaffShift::query()->lockForUpdate()->findOrFail($shift->id);

            $changes = array_intersect_key($data, array_flip(self::BLOCK_FIELDS));

            $this->assertNoConflict(
                [...$shift->toArray(), ...$changes],
                $this->activeBlocks($shift->user, except: $shift->id)
            );

            $shift->update($changes);

            return $shift->refresh();
        });
    }

    public function delete(StaffShift $shift): void
    {
        $shift->delete();
    }

    /**
     * Replace the whole weekly grid of `$employee` atomically.
     *
     * Blocks carrying an `id` are updated, blocks without one are created and
     * existing blocks missing from the payload are soft-deleted.
     *
     * @param  array<int, array<string, mixed>>  $blocks
     * @return Collection<int, StaffShift>
     */
    public function syncWeekly(User $employee, array $blocks): Collection
    {
        return DB::transaction(function () use ($employee, $blocks) {
            // Same per-employee lock as create/update: writes never interleave.
            $this->lockEmployee($employee->id, $employee->facility_id);

            // The grid is replaced as a whole, so only conflicts inside the
            // payload matter (already checked by the FormRequest); re-checked
            // here so the invariant does not depend on the caller.
            if (StaffShiftOverlap::firstConflict($blocks) !== null) {
                throw ValidationException::withMessages([
                    'blocks' => 'The weekly schedule has overlapping blocks.',
                ]);
            }

            $existing = StaffShift::query()
                ->where('facility_id', $employee->facility_id)
                ->where('user_id', $employee->id)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $keptIds = [];

            foreach ($blocks as $block) {
                $attributes = $this->blockAttributes($block);

                if (! empty($block['id']) && $existing->has($block['id'])) {
                    $shift = $existing->get($block['id']);
                    $shift->update($attributes);
                } else {
                    $shift = StaffShift::create([
                        ...$attributes,
                        'facility_id' => $employee->facility_id,
                        'user_id' => $employee->id,
                    ]);
                }

                $keptIds[] = $shift->id;
            }

            $existing->whereNotIn('id', $keptIds)->each->delete();

            return $this->weeklySchedule($employee);
        });
    }

    /** @return Collection<int, StaffShift> */
    public function weeklySchedule(User $employee): Collection
    {
        return StaffShift::query()
            ->where('facility_id', $employee->facility_id)
            ->where('user_id', $employee->id)
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();
    }

    /** Lock the employee row; every schedule write goes through it first. */
    private function lockEmployee(int $userId, ?int $facilityId): User
    {
        return User::query()
            ->whereKey($userId)
            ->where('facility_id', $facilityId)
            ->lockForUpdate()
            ->firstOrFail();
    }

    /** @return array<int, array<string, mixed>> */
    private function activeBlocks(User $employee, ?int $except = null): array
    {
        return StaffShift::query()
            ->where('facility_id', $employee->facility_id)
            ->where('user_id', $employee->id)
            ->where('is_active', true)
            ->when($except, fn ($query) => $query->whereKeyNot($except))
            ->lockForUpdate()
            ->get()
            ->map->toArray()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $candidate
     * @param  array<int, array<string, mixed>>  $others
     */
    private function assertNoConflict(array $candidate, array $others): void
    {
        if (StaffShiftOverlap::conflictsWithAny($candidate, $others)) {
            throw ValidationException::withMessages([
                'start_time' => 'This block overlaps another block of the same employee.',
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function blockAttributes(array $data): array
    {
        return [
            'day_of_week' => $data['day_of_week'],
            'start_time' => $data['start_time'],
            'end_time' => $data['end_time'],
            'block_type' => $data['block_type'] ?? ShiftBlockType::Work->value,
            'is_active' => $data['is_active'] ?? true,
            'notes' => $data['notes'] ?? null,
        ];
    }
}
