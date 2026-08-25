<?php

namespace App\Policies;

use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;

class NursingNotePolicy extends BasePolicy
{
    private const CREATE_ROLES = ['admin', 'nurse', 'caregiver'];
    private const WRITE_ROLES = ['admin', 'nurse'];
    private const READ_ROLES = ['admin', 'nurse', 'caregiver'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::READ_ROLES);
    }

    public function view(User $user, Resident $resident): bool
    {
        return $this->hasRole($user, self::READ_ROLES)
            && $resident->facility_id === $user->facility_id;
    }

    public function create(User $user, Resident $resident): bool
    {
        return $this->hasRole($user, self::CREATE_ROLES)
            && $resident->facility_id === $user->facility_id;
    }

    public function update(User $user, Resident $resident): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES)
            && $resident->facility_id === $user->facility_id;
    }

    public function delete(User $user, Resident $resident): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES)
            && $resident->facility_id === $user->facility_id;
    }
}