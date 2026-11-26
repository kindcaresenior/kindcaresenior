<?php

namespace App\Http\Resources;

use App\Models\AnthropometricMeasurement;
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
            $this->mergeWhen($this->resource->relationLoaded('invalidator'), fn () => [
                'invalidated_at' => $this->invalidated_at?->toISOString(),
                'invalidation_reason' => $this->invalidation_reason,
                'invalidated_by' => $this->invalidator === null ? null : [
                    'id' => $this->invalidator->id,
                    'name' => $this->invalidator->name,
                ],
            ]),
            'replaces' => $this->whenLoaded('replaces', $this->measurementLink(...)),
            'replaced_by' => $this->whenLoaded('replacedBy', $this->measurementLink(...)),
        ];
    }

    private function measurementLink(AnthropometricMeasurement $measurement): array
    {
        return [
            'id' => $measurement->id,
            'measured_at' => $measurement->measured_at->toISOString(),
            'weight_kg' => (float) $measurement->weight_kg,
        ];
    }
}
