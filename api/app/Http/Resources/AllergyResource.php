<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class AllergyResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'category' => $this->category,
            'severity' => $this->resource->pivot?->severity,
            'notes' => $this->resource->pivot?->notes,
            'identified_at' => $this->resource->pivot?->identified_at,
        ];
    }
}
