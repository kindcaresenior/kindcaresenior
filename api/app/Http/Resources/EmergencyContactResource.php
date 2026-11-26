<?php

namespace App\Http\Resources;

use App\Models\EmergencyContact;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin EmergencyContact */
class EmergencyContactResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'type' => $this->type?->value,
            'name' => $this->name,
            'crm' => $this->crm,
            'medical_specialty' => $this->medical_specialty,
            'phone' => $this->phone,
            'whatsapp' => $this->whatsapp,
            'same_as_phone' => $this->same_as_phone,
            'resident_id' => $this->resident_id,
            'sos_priority' => $this->sos_priority?->value,
            'email' => $this->email,
            'response_time_notes' => $this->response_time_notes,
            'contract_notes' => $this->contract_notes,
            'operational_notes' => $this->operational_notes,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
