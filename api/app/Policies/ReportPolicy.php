<?php

namespace App\Policies;

use App\Models\Facility;
use App\Models\User;
use Spatie\Permission\Exceptions\PermissionDoesNotExist;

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
    /**
     * Direct user permission (never granted to a role) that lets an admin read
     * the nursing evolutions of closed facilities (TASK-768a).
     */
    public const CLOSED_FACILITY_HISTORY_PERMISSION = 'view closed facility history';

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

    /**
     * Entry access to the nursing evolutions report: the own-facility rule, or
     * the closed facility history (the only way in for a user without facility).
     */
    public function viewNursingEvolutionsReport(User $user): bool
    {
        return $this->viewNursingEvolutions($user) || $this->viewClosedFacilityHistory($user);
    }

    /**
     * The single rule for the facility a nursing evolutions request selects.
     * A closed facility always needs the closed history access, even when it is
     * the user's own: a leftover link to it never skips the permission.
     */
    public function viewNursingEvolutionsOf(User $user, Facility $facility): bool
    {
        if ($facility->isClosed()) {
            return $this->viewClosedFacilityHistory($user);
        }

        if ($user->facility_id !== null && (int) $facility->id === (int) $user->facility_id) {
            return $this->viewNursingEvolutions($user);
        }

        return false;
    }

    /**
     * Admin role plus the permission granted directly to the user. The usual
     * Spatie check would also accept the permission through a role.
     */
    public function viewClosedFacilityHistory(User $user): bool
    {
        if (! $this->hasRole($user, 'admin')) {
            return false;
        }

        try {
            return $user->hasDirectPermission(self::CLOSED_FACILITY_HISTORY_PERMISSION);
        } catch (PermissionDoesNotExist) {
            return false;
        }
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
