<?php

namespace App\Http\Requests;

use App\Models\EmergencyContact;

class StoreEmergencyContactRequest extends EmergencyContactRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', EmergencyContact::class);
    }
}
