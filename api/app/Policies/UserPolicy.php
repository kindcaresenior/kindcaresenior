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

    /** Resend or revoke the e-mail invitation: same rule as editing (TASK-781c). */
    public function manageInvitation(User $actor, User $target): bool
    {
        return $this->update($actor, $target);
    }

    public function delete(User $actor, User $target): bool
    {
        return $actor->hasRole('admin');
    }
}
