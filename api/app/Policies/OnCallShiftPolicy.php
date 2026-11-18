<?php

namespace App\Policies;

use App\Models\OnCallShift;
use App\Models\User;

class OnCallShiftPolicy extends EmergencyAccessPolicy
{
    public function view(User $user, OnCallShift $shift): bool
    {
        return $this->canRead($user, $shift->facility_id);
    }

    public function update(User $user, OnCallShift $shift): bool
    {
        return $this->canManage($user, $shift->facility_id);
    }

    public function delete(User $user, OnCallShift $shift): bool
    {
        return $this->canManage($user, $shift->facility_id);
    }
}
