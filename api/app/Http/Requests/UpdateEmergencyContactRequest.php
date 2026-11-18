<?php

namespace App\Http\Requests;

class UpdateEmergencyContactRequest extends EmergencyContactRequest
{
    public function authorize(): bool
    {
        $contact = $this->contact();

        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        return $contact !== null
            && $contact->facility_id === $this->user()->facility_id
            && $this->user()->can('update', $contact);
    }
}
