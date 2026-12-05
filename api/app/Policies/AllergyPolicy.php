<?php

namespace App\Policies;

use App\Models\Resident;
use App\Models\User;

class AllergyPolicy extends BasePolicy
{
    private const WRITE_ROLES = ['admin', 'nurse'];

    private const READ_ROLES = ['admin', 'nurse', 'caregiver'];

    // Allergy names only, in batch, for the caregiver screen (TASK-727b). The
    // nutritionist also opens that screen; she does not get the resident's
    // allergy record (severity, notes, dates) through `view`.
    private const NAME_READ_ROLES = ['admin', 'nurse', 'caregiver', 'nutritionist'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::READ_ROLES);
    }

    public function viewCatalog(User $user): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES);
    }

    public function viewNames(User $user): bool
    {
        return $this->hasRole($user, self::NAME_READ_ROLES);
    }

    public function view(User $user, Resident $resident): bool
    {
        return $this->hasRole($user, self::READ_ROLES)
            && $resident->facility_id === $user->facility_id;
    }

    public function create(User $user, Resident $resident): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES)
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
