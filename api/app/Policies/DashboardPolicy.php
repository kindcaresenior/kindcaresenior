<?php

namespace App\Policies;

use App\Models\User;

class DashboardPolicy extends BasePolicy
{
    private const ALLOWED_ROLES = ['admin', 'nurse', 'caregiver'];

    public function view(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }
}
