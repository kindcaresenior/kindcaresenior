<?php

namespace App\Services;

use App\Enums\ShiftBlockType;
use App\Models\StaffScheduleCycle;
use App\Models\StaffShift;
use App\Models\User;
use App\Support\StaffCycle;
use App\Support\StaffShiftOverlap;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StaffShiftService
{
    private const BLOCK_FIELDS = [
        'day_of_week', 'week_index', 'start_time', 'end_time', 'block_type', 'is_active', 'notes',
    ];

    /**
     * Writes for one employee are serialized by a row lock on that employee,
     * and the overlap check runs inside it: two concurrent requests can no
     * longer both validate against the same grid and save conflicting blocks.
     *
     * @param  array<string, mixed>  $data  validated payload
     *
     * @throws ValidationException when the block overlaps another one or its
     *                             week is outside the employee's cycle
     */
    public function create(User $actor, array $data): StaffShift
    {
        return DB::transaction(function () use ($actor, $data) {
            $employee = $this->lockEmployee((int) $data['user_id'], $actor->facility_id);
            $weeks = $this->cycleFor($employee)->cycle_weeks;

            $this->assertWeekIndex($data['week_index'] ?? 0, $weeks, 'week_index');
            $this->assertNoConflict($data, $this->activeBlocks($employee), $weeks);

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
     * @throws ValidationException when the result overlaps another block or
     *                             its week is outside the employee's cycle
     */
    public function update(StaffShift $shift, array $data): StaffShift
    {
        return DB::transaction(function () use ($shift, $data) {
            $employee = $this->lockEmployee($shift->user_id, $shift->facility_id);
            $weeks = $this->cycleFor($employee)->cycle_weeks;

            // Re-read under the lock: it may have changed since route binding.
            $shift = StaffShift::query()->lockForUpdate()->findOrFail($shift->id);

            $changes = array_intersect_key($data, array_flip(self::BLOCK_FIELDS));
            $candidate = [...$shift->toArray(), ...$changes];

            $this->assertWeekIndex($candidate['week_index'] ?? 0, $weeks, 'week_index');
            $this->assertNoConflict($candidate, $this->activeBlocks($employee, except: $shift->id), $weeks);

            $shift->update($changes);

            return $shift->refresh();
        });
    }

    public function delete(StaffShift $shift): void
    {
        $shift->delete();
    }

    /**
     * Replace the whole schedule of `$employee` atomically, and optionally its
     * cycle (`cycle_weeks` / `anchor_date`) in the same transaction.
     *
     * Blocks carrying an `id` are updated, blocks without one are created and
     * existing blocks missing from the payload are soft-deleted. The blocks
     * are validated against the cycle that will be in effect after the save,
     * so shrinking a 2-week cycle with week-B blocks in the payload is refused.
     *
     * @param  array<int, array<string, mixed>>  $blocks
     * @param  array{cycle_weeks?: int, anchor_date?: string|null}|null  $cycle
     * @return Collection<int, StaffShift>
     *
     * @throws ValidationException
     */
    public function syncWeekly(User $employee, array $blocks, ?array $cycle = null): Collection
    {
        return DB::transaction(function () use ($employee, $blocks, $cycle) {
            // Same per-employee lock as create/update: writes never interleave.
            $this->lockEmployee($employee->id, $employee->facility_id);

            $current = $this->cycleFor($employee);
            $weeks = (int) ($cycle['cycle_weeks'] ?? $current->cycle_weeks);
            $anchor = ($cycle['anchor_date'] ?? null) ?: $current->anchor_date;

            if ($weeks > 1 && $anchor === null) {
                throw ValidationException::withMessages([
                    'anchor_date' => 'The anchor date is required for cycles longer than one week.',
                ]);
            }

            foreach ($blocks as $index => $block) {
                $this->assertWeekIndex($block['week_index'] ?? 0, $weeks, "blocks.{$index}.week_index");
            }

            // The grid is replaced as a whole, so only conflicts inside the
            // payload matter (already checked by the FormRequest); re-checked
            // here so the invariant does not depend on the caller.
            if (StaffShiftOverlap::firstConflict($blocks, $weeks) !== null) {
                throw ValidationException::withMessages([
                    'blocks' => 'The weekly schedule has overlapping blocks.',
                ]);
            }

            if ($cycle !== null && array_key_exists('cycle_weeks', $cycle)) {
                $this->saveCycle($employee, $weeks, $anchor);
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
            ->orderBy('week_index')
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();
    }

    /**
     * The employee's cycle. Without a stored row it is the default 1-week
     * cycle (an unsaved instance), so callers never have to special-case it.
     */
    public function cycleFor(User $employee): StaffScheduleCycle
    {
        return StaffScheduleCycle::query()->where('user_id', $employee->id)->first()
            ?? new StaffScheduleCycle([
                'facility_id' => $employee->facility_id,
                'user_id' => $employee->id,
                'cycle_weeks' => 1,
            ]);
    }

    /**
     * API-ready summary of the employee's cycle.
     *
     * @return array{user_id: int, cycle_weeks: int, anchor_date: string|null, current_week_index: int}
     */
    public function cycleSummary(User $employee, ?CarbonInterface $on = null): array
    {
        $cycle = $this->cycleFor($employee);

        return [
            'user_id' => $employee->id,
            'cycle_weeks' => $cycle->cycle_weeks,
            'anchor_date' => $cycle->anchor_date?->toDateString(),
            'current_week_index' => StaffCycle::weekIndex($cycle->cycle_weeks, $cycle->anchor_date, $on ?? now()),
        ];
    }

    /** Create or update the employee's cycle (call under the employee lock). */
    public function saveCycle(User $employee, int $weeks, mixed $anchor): StaffScheduleCycle
    {
        return StaffScheduleCycle::updateOrCreate(
            ['user_id' => $employee->id],
            [
                'facility_id' => $employee->facility_id,
                'cycle_weeks' => $weeks,
                'anchor_date' => $anchor,
            ]
        );
    }

    /** Lock the employee row; every schedule write goes through it first. */
    public function lockEmployee(int $userId, ?int $facilityId): User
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

    private function assertWeekIndex(mixed $weekIndex, int $cycleWeeks, string $key): void
    {
        if ((int) $weekIndex >= $cycleWeeks) {
            throw ValidationException::withMessages([
                $key => 'The week index is outside the employee\'s schedule cycle.',
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $candidate
     * @param  array<int, array<string, mixed>>  $others
     */
    private function assertNoConflict(array $candidate, array $others, int $cycleWeeks): void
    {
        if (StaffShiftOverlap::conflictsWithAny($candidate, $others, $cycleWeeks)) {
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
            'week_index' => $data['week_index'] ?? 0,
            'start_time' => $data['start_time'],
            'end_time' => $data['end_time'],
            'block_type' => $data['block_type'] ?? ShiftBlockType::Work->value,
            'is_active' => $data['is_active'] ?? true,
            'notes' => $data['notes'] ?? null,
        ];
    }
}
