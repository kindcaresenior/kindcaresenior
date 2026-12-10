<?php

namespace App\Http\Requests;

class UpdateEmergencyContactRequest extends EmergencyContactRequest
{
    public function authorize(): bool
    {
        $contact = $this->contact();

        return $contact !== null && $this->user()->can('update', $contact);
    }
}
