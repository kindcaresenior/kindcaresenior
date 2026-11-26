<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\User;

/** Access rules shared by the SOS module: contacts and on-call shifts. */
abstract class EmergencyAccessPolicy extends BasePolicy
{
    private const MANAGER_ROLES = [UserRole::Admin->value, UserRole::HeadNurse->value];

    private const READER_ROLES = [UserRole::Nurse->value, UserRole::Caregiver->value, UserRole::Doctor->value];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, [...self::MANAGER_ROLES, ...self::READER_ROLES]);
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES) && $user->facility_id !== null;
    }

    protected function canRead(User $user, int $facilityId): bool
    {
        return $this->viewAny($user) && $user->facility_id === $facilityId;
    }

    protected function canManage(User $user, int $facilityId): bool
    {
        return $this->hasRole($user, self::MANAGER_ROLES) && $user->facility_id === $facilityId;
    }
}
