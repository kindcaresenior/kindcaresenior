<?php

namespace App\Policies;

use App\Models\User;

abstract class BasePolicy
{
    /**
     * Check if the user has any of the specified roles.
     *
     * This method encapsulates the Spatie Permission check so that concrete
     * Policies don't repeat `$user->hasAnyRole(...)` logic everywhere.
     *
     * @param  string|array  $roles  A single role name or an array of role names
     * @return bool  True if the user has at least one of the specified roles
     */
    protected function hasRole(User $user, string|array $roles): bool
    {
        if (is_string($roles)) {
            return $user->hasRole($roles);
        }

        foreach ($roles as $role) {
            if ($user->hasRole($role)) {
                return true;
            }
        }

        return false;
    }
}