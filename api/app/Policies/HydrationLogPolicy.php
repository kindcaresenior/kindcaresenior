<?php

namespace App\Policies;

use App\Models\HydrationLog;
use App\Models\User;

class HydrationLogPolicy extends BasePolicy
{
    private const ALLOWED_ROLES = ['admin', 'nurse', 'caregiver', 'nutritionist'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }

    public function view(User $user, HydrationLog $log): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES)
            && $log->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, self::ALLOWED_ROLES);
    }
}
