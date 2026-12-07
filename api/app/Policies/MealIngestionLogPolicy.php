<?php

namespace App\Policies;

use App\Models\MealIngestionLog;
use App\Models\Resident;
use App\Models\User;

class MealIngestionLogPolicy extends BasePolicy
{
    private const ALLOWED_ROLES = ['admin', 'nurse', 'caregiver', 'nutritionist'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }

    public function viewForResident(User $user, Resident $resident): bool
    {
        return $this->viewAny($user) && $resident->facility_id === $user->facility_id;
    }

    public function view(User $user, MealIngestionLog $log): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES)
            && $log->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }

    public function createForResident(User $user, Resident $resident): bool
    {
        return $this->create($user) && $resident->facility_id === $user->facility_id;
    }
}
