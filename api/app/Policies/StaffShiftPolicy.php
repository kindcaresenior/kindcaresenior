<?php

namespace App\Policies;

use App\Models\StaffShift;
use App\Models\User;

class StaffShiftPolicy extends BasePolicy
{
    /** Roles that manage the facility's staff schedule. */
    private const MANAGER_ROLES = ['admin', 'nurse'];

    /** Roles that can read their own schedule (read-only). */
    private const STAFF_ROLES = ['caregiver', 'nutritionist', 'kitchen'];

    /**
     * Anyone but `familiar` can list; non-managers get a list restricted to
     * their own blocks (the controller applies the filter).
     */
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, [...self::MANAGER_ROLES, ...self::STAFF_ROLES]);
    }

    /** Whether the user sees the whole facility schedule (not just their own). */
    public function viewAll(User $user): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES) && $user->facility_id !== null;
    }

    public function view(User $user, StaffShift $shift): bool
    {
        if ($shift->facility_id !== $user->facility_id) {
            return false;
        }

        if ($this->hasRole($user, self::MANAGER_ROLES)) {
            return true;
        }

        return $this->hasRole($user, self::STAFF_ROLES) && $shift->user_id === $user->id;
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES) && $user->facility_id !== null;
    }

    public function update(User $user, StaffShift $shift): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES)
            && $shift->facility_id === $user->facility_id;
    }

    public function delete(User $user, StaffShift $shift): bool
    {
        return $this->update($user, $shift);
    }

    /** Replace a whole weekly grid for `$employee` (PUT weekly-schedule). */
    public function syncWeekly(User $user, User $employee): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES)
            && $employee->facility_id === $user->facility_id;
    }

    /** Summary of schedule blocks starting on a weekday. */
    public function viewCoverage(User $user): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES) && $user->facility_id !== null;
    }

    /** Copy one employee's schedule onto another. */
    public function copySchedule(User $user): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES) && $user->facility_id !== null;
    }

    /** Read an employee's schedule cycle: managers any, staff only their own. */
    public function viewCycle(User $user, User $employee): bool
    {
        if ($employee->facility_id !== $user->facility_id) {
            return false;
        }

        if ($this->hasRole($user, self::MANAGER_ROLES)) {
            return true;
        }

        return $this->hasRole($user, self::STAFF_ROLES) && $employee->id === $user->id;
    }
}
