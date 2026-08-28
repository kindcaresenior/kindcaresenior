<?php

namespace App\Policies;

use App\Models\MedicationSchedule;
use App\Models\User;

class MedicationSchedulePolicy extends BasePolicy
{
    private const ALLOWED_ROLES = ['admin', 'nurse', 'caregiver'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }

    public function view(User $user, MedicationSchedule $schedule): bool
    {
        if (! $this->hasRole($user, self::ALLOWED_ROLES)) {
            return false;
        }

        return $schedule->resident->facility_id === $user->facility_id;
    }

    public function update(User $user, MedicationSchedule $schedule): bool
    {
        if (! $this->hasRole($user, self::ALLOWED_ROLES)) {
            return false;
        }

        return $schedule->resident->facility_id === $user->facility_id;
    }
}
