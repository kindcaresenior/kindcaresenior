<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'name' => $this->name,
            'description' => $this->description,
            'floor' => $this->floor,
            'type' => $this->type?->value,
            'status' => $this->status?->value,
        ];
    }
}
