<?php

namespace App\Policies;

use App\Models\EmployeePosition;
use App\Models\User;

class EmployeePositionPolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']);
    }

    public function view(User $user, EmployeePosition $position): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']);
    }

    public function create(User $user): bool
    {
        return $user->hasRole('admin');
    }

    public function update(User $user, EmployeePosition $position): bool
    {
        return $user->hasRole('admin');
    }

    public function delete(User $user, EmployeePosition $position): bool
    {
        return $user->hasRole('admin');
    }
}
