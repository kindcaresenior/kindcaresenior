<?php

namespace App\Http\Resources;

use App\Services\FacilityService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FacilityResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'cnpj' => $this->cnpj,
            'address' => $this->address,
            'city' => $this->city,
            'state' => $this->state,
            'zip' => $this->zip,
            'phone' => $this->phone,
            'email' => $this->email,
            'unit_type' => $this->unit_type?->value,
            'legal_name' => $this->legal_name,
            'health_license' => $this->health_license,
            'tax_registration' => $this->tax_registration,
            'address_complement' => $this->address_complement,
            'neighborhood' => $this->neighborhood,
            'whatsapp' => $this->whatsapp,
            'technical_manager' => $this->technical_manager,
            'bed_capacity' => $this->bed_capacity,
            'in_use' => $this->whenHas('has_active_residents', fn () => FacilityService::hasActiveLinks($this->resource)),
            'occupied_beds' => $this->whenCounted('occupied_beds'),
            'active_employees' => $this->whenCounted('active_employees'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
