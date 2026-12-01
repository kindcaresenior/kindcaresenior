<?php

namespace App\Policies;

use App\Models\User;
use App\Models\Wing;

class WingPolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']);
    }

    public function view(User $user, Wing $wing): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse'])) {
            return false;
        }

        return $wing->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        // An admin always may: StoreWingRequest makes sure the wing gets a facility.
        if ($user->hasRole('admin')) {
            return true;
        }

        return $user->hasRole('nurse') && $user->facility_id !== null;
    }

    public function update(User $user, Wing $wing): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse'])) {
            return false;
        }

        return $wing->facility_id === $user->facility_id;
    }

    public function delete(User $user, Wing $wing): bool
    {
        return $user->hasRole('admin') && $wing->facility_id === $user->facility_id;
    }
}
