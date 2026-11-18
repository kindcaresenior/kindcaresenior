<?php

namespace App\Http\Resources;

use App\Models\OnCallShift;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin OnCallShift */
class OnCallShiftResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $doctor = $this->emergencyContact;

        return [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'emergency_contact_id' => $this->emergency_contact_id,
            'user_id' => $this->user_id,
            'contact_name' => $doctor?->name,
            'crm' => $doctor?->crm,
            'specialty' => $doctor?->medical_specialty,
            'phone' => $doctor?->phone,
            'whatsapp' => $doctor?->whatsapp,
            // Facility local time, hence no timezone suffix.
            'starts_at' => $this->starts_at?->format('Y-m-d H:i'),
            'ends_at' => $this->ends_at?->format('Y-m-d H:i'),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
