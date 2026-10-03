<?php

namespace App\Policies;

use App\Models\NutritionalPrescription;
use App\Models\User;

class NutritionalPrescriptionPolicy extends BasePolicy
{
    private const WRITE_ROLES = ['admin', 'nutritionist'];

    private const READ_ROLES = ['admin', 'nutritionist', 'nurse', 'caregiver', 'kitchen'];

    public function viewAny(User $user): bool
    {
        return $this->hasRole($user, self::READ_ROLES);
    }

    public function view(User $user, NutritionalPrescription $prescription): bool
    {
        return $this->hasRole($user, self::READ_ROLES)
            && $prescription->facility_id === $user->facility_id;
    }

    public function create(User $user): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES);
    }

    public function update(User $user, NutritionalPrescription $prescription): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES)
            && $prescription->facility_id === $user->facility_id;
    }

    public function delete(User $user, NutritionalPrescription $prescription): bool
    {
        return $this->hasRole($user, self::WRITE_ROLES)
            && $prescription->facility_id === $user->facility_id;
    }

    public function forceDelete(User $user, NutritionalPrescription $prescription): bool
    {
        return $this->delete($user, $prescription);
    }
}
