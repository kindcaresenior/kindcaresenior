<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class VitalSignResource extends JsonResource
{
    public function toArray($request): array
    {
        $recorder = $this->resource->relationLoaded('recorder') ? $this->resource->recorder : null;

        return [
            'id' => $this->id,
            'nursing_note_id' => $this->nursing_note_id,
            'measured_at' => $this->measured_at?->toISOString(),
            'systolic_pressure' => $this->intOrNull($this->systolic_pressure),
            'diastolic_pressure' => $this->intOrNull($this->diastolic_pressure),
            'heart_rate' => $this->intOrNull($this->heart_rate),
            'temperature' => $this->temperature === null ? null : (float) $this->temperature,
            'oxygen_saturation' => $this->intOrNull($this->oxygen_saturation),
            'respiratory_rate' => $this->intOrNull($this->respiratory_rate),
            'blood_glucose' => $this->intOrNull($this->blood_glucose),
            'recorded_by' => $this->when(
                $this->resource->relationLoaded('recorder'),
                fn () => $recorder ? ['id' => $recorder->id, 'name' => $recorder->name] : null
            ),
        ];
    }

    private function intOrNull(mixed $value): ?int
    {
        return $value === null ? null : (int) $value;
    }
}
