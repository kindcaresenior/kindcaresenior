<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasRole('admin');
    }

    public function view(User $actor, User $target): bool
    {
        return $actor->hasRole('admin') || $actor->is($target);
    }

    public function create(User $actor): bool
    {
        return $actor->hasRole('admin');
    }

    public function update(User $actor, User $target): bool
    {
        return $actor->hasRole('admin');
    }

    public function delete(User $actor, User $target): bool
    {
        return $actor->hasRole('admin');
    }
}
