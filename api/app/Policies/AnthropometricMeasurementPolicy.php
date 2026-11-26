<?php

namespace App\Policies;

use App\Models\Resident;
use App\Models\User;

class AnthropometricMeasurementPolicy extends BasePolicy
{
    private const ROLES = ['admin', 'nurse', 'caregiver'];

    public function viewAny(User $user): bool
    {
        return $user->facility_id !== null && $this->hasRole($user, self::ROLES);
    }

    public function view(User $user, Resident $resident): bool
    {
        return $this->viewAny($user) && $user->facility_id === $resident->facility_id;
    }

    public function create(User $user, Resident $resident): bool
    {
        return $this->view($user, $resident);
    }

    public function invalidate(User $user, Resident $resident): bool
    {
        return $user->facility_id !== null
            && $user->facility_id === $resident->facility_id
            && $this->hasRole($user, ['admin', 'nurse']);
    }
}
