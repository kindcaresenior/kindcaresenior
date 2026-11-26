<?php

namespace App\Policies;

use App\Models\StorageLocation;
use App\Models\User;

class StorageLocationPolicy extends BasePolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']);
    }

    public function view(User $user, StorageLocation $storageLocation): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse'])) {
            return false;
        }

        return $storageLocation->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, ['admin', 'nurse']) && $user->facility_id !== null;
    }

    public function update(User $user, StorageLocation $storageLocation): bool
    {
        if (! $this->hasRole($user, ['admin', 'nurse'])) {
            return false;
        }

        return $storageLocation->facility_id === $user->facility_id;
    }

    public function delete(User $user, StorageLocation $storageLocation): bool
    {
        return $user->hasRole('admin') && $storageLocation->facility_id === $user->facility_id;
    }

    public function forceDelete(User $user, StorageLocation $storageLocation): bool
    {
        return $this->delete($user, $storageLocation);
    }
}
