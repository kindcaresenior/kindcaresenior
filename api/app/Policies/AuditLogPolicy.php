<?php

namespace App\Policies;

use App\Models\User;

class AuditLogPolicy extends BasePolicy
{
    private const ALLOWED_ROLES = ['admin', 'nurse', 'caregiver'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }
}
