<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FacilityWingOptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'type' => $this->type->value,
            'floor' => $this->floor,
            'linked' => $this->facility_id !== null,
            'in_use' => $this->residents_exists || $this->employees_exists,
        ];
    }
}
