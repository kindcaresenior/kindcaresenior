<?php

namespace App\Policies;

use App\Models\Facility;
use App\Models\User;

class FacilityPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Facility $facility): bool
    {
        return $user->hasRole('admin') || $user->facility_id === $facility->id;
    }

    public function create(User $user): bool
    {
        return $user->hasRole('admin');
    }

    public function update(User $user, Facility $facility): bool
    {
        return $user->hasRole('admin');
    }

    public function delete(User $user, Facility $facility): bool
    {
        return $user->hasRole('admin');
    }
}
