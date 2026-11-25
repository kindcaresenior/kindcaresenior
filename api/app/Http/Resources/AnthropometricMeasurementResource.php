<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class AnthropometricMeasurementResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'measured_at' => $this->measured_at->toISOString(),
            'weight_kg' => (float) $this->weight_kg,
            'height_cm' => (float) $this->height_cm,
            'bmi' => (float) $this->bmi,
            'is_estimated' => $this->is_estimated,
            'notes' => $this->notes,
            'status' => $this->status->value,
            'recorded_by' => ['id' => $this->recorder->id, 'name' => $this->recorder->name],
            'created_at' => $this->created_at->toISOString(),
        ];
    }
}
