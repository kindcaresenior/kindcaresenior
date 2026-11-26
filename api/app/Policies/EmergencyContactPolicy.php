<?php

namespace App\Policies;

use App\Models\EmergencyContact;
use App\Models\User;

class EmergencyContactPolicy extends EmergencyAccessPolicy
{
    public function view(User $user, EmergencyContact $contact): bool
    {
        return $this->canRead($user, $contact->facility_id);
    }

    public function update(User $user, EmergencyContact $contact): bool
    {
        return $this->canManage($user, $contact->facility_id);
    }

    public function delete(User $user, EmergencyContact $contact): bool
    {
        return $this->canManage($user, $contact->facility_id);
    }
}
