<?php

namespace App\Policies;

use App\Models\Employee;
use App\Models\User;

class EmployeePolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']);
    }

    public function view(User $user, Employee $employee): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse'])) {
            return false;
        }

        return $employee->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']) && $user->facility_id !== null;
    }

    public function update(User $user, Employee $employee): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse'])) {
            return false;
        }

        return $employee->facility_id === $user->facility_id;
    }

    public function delete(User $user, Employee $employee): bool
    {
        return $user->hasRole('admin') && $employee->facility_id === $user->facility_id;
    }

    public function forceDelete(User $user, Employee $employee): bool
    {
        return $this->delete($user, $employee);
    }
}
