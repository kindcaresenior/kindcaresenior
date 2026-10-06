<?php

namespace App\Policies;

use App\Models\User;

class KitchenProductionPolicy extends BasePolicy
{
    private const ALLOWED_ROLES = ['admin', 'nutritionist', 'kitchen', 'nurse'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }
}
