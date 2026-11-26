<?php

namespace App\Policies;

use App\Models\Resident;
use App\Models\User;

class ResidentPolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse', 'caregiver', 'nutritionist']);
    }

    public function viewInactive(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse', 'caregiver']);
    }

    public function view(User $user, Resident $resident): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse', 'caregiver', 'nutritionist'])) {
            return false;
        }

        return $resident->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $user->hasRole('admin') || $user->hasRole('nurse');
    }

    public function update(User $user, Resident $resident): bool
    {
        if (! ($user->hasRole('admin') || $user->hasRole('nurse'))) {
            return false;
        }

        return $resident->facility_id === $user->facility_id;
    }

    public function delete(User $user, Resident $resident): bool
    {
        return $user->hasRole('admin') && $resident->facility_id === $user->facility_id;
    }

    public function forceDelete(User $user, Resident $resident): bool
    {
        return $this->delete($user, $resident);
    }
}
