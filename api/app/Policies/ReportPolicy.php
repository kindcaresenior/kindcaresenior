<?php

namespace App\Policies;

use App\Models\User;

/**
 * Authorization for the read-only reports module (TASK-312).
 *
 * Reports are aggregate views: there is no record instance to compare, so every
 * ability is a role check plus the facility requirement (a user without a
 * facility has no data scope and must never see a report). The export endpoints
 * reuse the ability of their report — no separate "export" permission.
 *
 * Role checks live here only; controllers call this policy, never hasRole().
 */
class ReportPolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nurse', 'nutritionist', 'caregiver']);
    }

    public function viewNursingEvolutions(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nurse', 'caregiver']);
    }

    public function viewResidentEvolution(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nurse', 'caregiver']);
    }

    public function viewOccupancy(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nurse']);
    }

    public function viewMedicationAdherence(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nurse']);
    }

    public function viewStock(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nurse']);
    }

    public function viewNutrition(User $user): bool
    {
        return $this->hasFacility($user)
            && $this->hasRole($user, ['admin', 'nutritionist', 'nurse']);
    }

    private function hasFacility(User $user): bool
    {
        return $user->facility_id !== null;
    }
}
