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
        if ($actor->hasRole('admin')) {
            return $this->sameFacility($actor, $target);
        }

        return $actor->is($target);
    }

    public function create(User $actor): bool
    {
        return $actor->hasRole('admin') && $actor->facility_id !== null;
    }

    public function update(User $actor, User $target): bool
    {
        return $actor->hasRole('admin') && $this->sameFacility($actor, $target);
    }

    public function delete(User $actor, User $target): bool
    {
        return $actor->hasRole('admin') && $this->sameFacility($actor, $target);
    }

    private function sameFacility(User $actor, User $target): bool
    {
        return $actor->facility_id !== null && $actor->facility_id === $target->facility_id;
    }
}
