<?php

namespace App\Services;

use App\Enums\ShiftBlockType;
use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\StaffShift;
use App\Models\User;
use App\Support\StaffCycle;
use App\Support\StaffShiftOverlap;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StaffCoverageService
{
    public function __construct(private readonly StaffShiftService $shifts) {}

    /**
     * Coverage for a weekday of the CURRENT week (Sunday-based), by role and
     * block type. See {@see getCoverageForDate()}.
     *
     * @return array<string, mixed>
     */
    public function getDailyCoverage(int $facilityId, int $dayOfWeek): array
    {
        return $this->getCoverageForDate(
            $facilityId,
            StaffCycle::weekStart(CarbonImmutable::now())->addDays($dayOfWeek)
        );
    }

    /**
     * Staff scheduled on a date, grouped by role and block type.
     *
     * Employees on a 2-week cycle (e.g. 12x36) only count when the block's
     * `week_index` matches the cycle week that `$date` falls in; everyone
     * else repeats every week.
     *
     * Blocks are attributed to the weekday on which they START: an overnight
     * block (e.g. Monday 19:00 → Tuesday 07:00) counts for Monday only, not for
     * the Tuesday morning it runs into. This is the headcount of shifts that
     * begin that day, not the staff effectively present at every hour.
     *
     * Only active blocks of active (non-deleted) employees count. Each
     * employee is counted once per role and block type, however many blocks
     * they have that day. An employee holding several roles counts for each
     * of them; the overall `employees` total counts them once. A head nurse
     * also holds `nurse` and is counted only under that role.
     *
     * @return array{
     *     date: string,
     *     day_of_week: int,
     *     roles: array<string, array{work: int, break: int, on_call: int, employees: int}>,
     *     totals: array{work: int, break: int, on_call: int, employees: int}
     * }
     */
    public function getCoverageForDate(int $facilityId, CarbonInterface $date): array
    {
        $dayOfWeek = $date->dayOfWeek;
        $tables = config('permission.table_names');

        $rows = DB::table('staff_shifts')
            ->join('users', 'users.id', '=', 'staff_shifts.user_id')
            ->leftJoin('staff_schedule_cycles as cycles', 'cycles.user_id', '=', 'staff_shifts.user_id')
            ->join($tables['model_has_roles'], function ($join) use ($tables) {
                $join->on("{$tables['model_has_roles']}.model_id", '=', 'users.id')
                    ->where("{$tables['model_has_roles']}.model_type", (new User)->getMorphClass());
            })
            ->join($tables['roles'], "{$tables['roles']}.id", '=', "{$tables['model_has_roles']}.role_id")
            ->where("{$tables['roles']}.name", '!=', UserRole::HeadNurse->value)
            ->where('staff_shifts.facility_id', $facilityId)
            ->where('staff_shifts.day_of_week', $dayOfWeek)
            ->where('staff_shifts.is_active', true)
            ->whereNull('staff_shifts.deleted_at')
            ->whereNull('users.deleted_at')
            ->where('users.status', Status::Active->value)
            ->distinct()
            ->get([
                'staff_shifts.user_id',
                'staff_shifts.block_type',
                'staff_shifts.week_index',
                'cycles.cycle_weeks',
                'cycles.anchor_date',
                "{$tables['roles']}.name as role",
            ])
            // Keep only the blocks of the cycle week this date falls in.
            ->filter(fn ($row) => (int) $row->week_index === StaffCycle::weekIndex(
                (int) ($row->cycle_weeks ?? 1),
                $row->anchor_date ? Carbon::parse($row->anchor_date) : null,
                $date
            ));

        $empty = $this->emptyCounts();
        $roles = [];
        $employeesByRole = [];
        $allEmployees = [];
        $totals = $empty;

        foreach ($rows as $row) {
            $roles[$row->role] ??= $empty;
            $roles[$row->role][$row->block_type]++;
            $employeesByRole[$row->role][$row->user_id] = true;
            $allEmployees[$row->user_id] = true;
        }

        foreach ($roles as $role => $counts) {
            $roles[$role]['employees'] = count($employeesByRole[$role]);

            foreach (ShiftBlockType::values() as $type) {
                $totals[$type] += $counts[$type];
            }
        }

        $totals['employees'] = count($allEmployees);
        ksort($roles);

        return [
            'date' => $date->toDateString(),
            'day_of_week' => $dayOfWeek,
            'roles' => $roles,
            'totals' => $totals,
        ];
    }

    /**
     * Copy the schedule of `$sourceUser` onto `$targetUser`, atomically.
     *
     * Whole schedule (no `$dayOfWeek`): the target's blocks are replaced and
     * the target adopts the source's cycle (1 or 2 weeks). For a 2-week cycle
     * `$anchorDate` sets the target's cycle week 0 — pass the other week to
     * give a colleague the opposite 12x36 alternation; it defaults to the
     * source's anchor.
     *
     * One weekday: only that weekday (in every cycle week) is replaced on the
     * target and the rest is kept, so both employees must already be on the
     * same cycle length.
     *
     * Whatever the target had in the replaced scope is soft-deleted. Both
     * employees must belong to the same facility.
     *
     * @throws AuthorizationException when the employees are in different facilities
     * @throws ValidationException when the cycles are incompatible or the
     *                             resulting grid has overlapping blocks
     */
    public function copySchedule(User $sourceUser, User $targetUser, ?int $dayOfWeek = null, ?string $anchorDate = null): void
    {
        if ($sourceUser->facility_id === null || $sourceUser->facility_id !== $targetUser->facility_id) {
            throw new AuthorizationException('Both employees must belong to the same facility.');
        }

        if ($sourceUser->is($targetUser)) {
            throw ValidationException::withMessages([
                'target_user_id' => 'The target employee must differ from the source employee.',
            ]);
        }

        DB::transaction(function () use ($sourceUser, $targetUser, $dayOfWeek, $anchorDate) {
            // Always lock in id order so two opposite copies cannot deadlock.
            foreach (collect([$sourceUser->id, $targetUser->id])->sort() as $userId) {
                $this->shifts->lockEmployee($userId, $sourceUser->facility_id);
            }

            $sourceCycle = $this->shifts->cycleFor($sourceUser);
            $targetCycle = $this->shifts->cycleFor($targetUser);
            $weeks = $sourceCycle->cycle_weeks;

            if ($dayOfWeek !== null && $weeks !== $targetCycle->cycle_weeks) {
                throw ValidationException::withMessages([
                    'day_of_week' => 'The employees have different schedule cycles; copy the whole schedule instead.',
                ]);
            }

            $scope = fn ($query) => $query
                ->where('facility_id', $sourceUser->facility_id)
                ->when($dayOfWeek !== null, fn ($q) => $q->where('day_of_week', $dayOfWeek));

            $sourceBlocks = StaffShift::query()
                ->where('user_id', $sourceUser->id)
                ->tap($scope)
                ->get();

            // A whole-schedule copy replaces everything, so nothing is kept; a
            // partial copy keeps every other weekday of the target.
            $kept = $dayOfWeek === null
                ? collect()
                : StaffShift::query()
                    ->where('user_id', $targetUser->id)
                    ->where('facility_id', $sourceUser->facility_id)
                    ->where('day_of_week', '!=', $dayOfWeek)
                    ->where('is_active', true)
                    ->get();

            // An overnight block can spill over into a neighbouring day: check
            // the resulting grid, not just the copied blocks.
            $resulting = $kept
                ->concat($sourceBlocks->where('is_active', true))
                ->map->toArray()
                ->all();

            if (StaffShiftOverlap::firstConflict($resulting, $weeks) !== null) {
                throw ValidationException::withMessages([
                    'day_of_week' => 'The copied blocks would overlap existing blocks of the target employee.',
                ]);
            }

            if ($dayOfWeek === null) {
                $anchor = $weeks > 1 ? ($anchorDate ?: $sourceCycle->anchor_date) : null;
                $this->shifts->saveCycle($targetUser, $weeks, $anchor);
            }

            StaffShift::query()
                ->where('user_id', $targetUser->id)
                ->tap($scope)
                ->get()
                ->each->delete();

            foreach ($sourceBlocks as $block) {
                StaffShift::create([
                    'facility_id' => $sourceUser->facility_id,
                    'user_id' => $targetUser->id,
                    'day_of_week' => $block->day_of_week,
                    'week_index' => $block->week_index,
                    'start_time' => $block->start_time,
                    'end_time' => $block->end_time,
                    'block_type' => $block->block_type,
                    'is_active' => $block->is_active,
                    'notes' => $block->notes,
                ]);
            }
        });
    }

    /** @return array{work: int, break: int, on_call: int, employees: int} */
    private function emptyCounts(): array
    {
        return [
            ShiftBlockType::Work->value => 0,
            ShiftBlockType::Break->value => 0,
            ShiftBlockType::OnCall->value => 0,
            'employees' => 0,
        ];
    }
}
