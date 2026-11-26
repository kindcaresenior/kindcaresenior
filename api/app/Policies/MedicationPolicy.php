<?php

namespace App\Policies;

use App\Models\Medication;
use App\Models\User;

class MedicationPolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse', 'caregiver']);
    }

    public function view(User $user, Medication $medication): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse', 'caregiver'])) {
            return false;
        }

        return $medication->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $user->hasRole('admin') || $user->hasRole('nurse');
    }

    public function update(User $user, Medication $medication): bool
    {
        if (! ($user->hasRole('admin') || $user->hasRole('nurse'))) {
            return false;
        }

        return $medication->facility_id === $user->facility_id;
    }

    public function delete(User $user, Medication $medication): bool
    {
        return $user->hasRole('admin') && $medication->facility_id === $user->facility_id;
    }

    public function forceDelete(User $user, Medication $medication): bool
    {
        return $this->delete($user, $medication);
    }
}
