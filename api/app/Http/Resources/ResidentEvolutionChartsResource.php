<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ResidentEvolutionChartsResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'period' => $this->resource['period']->toArray(),
            'vital_signs' => array_map(fn (array $vitalSign) => [
                'measured_at' => $vitalSign['measured_at']->toISOString(),
                'systolic' => $vitalSign['systolic'],
                'diastolic' => $vitalSign['diastolic'],
                'heart_rate' => $vitalSign['heart_rate'],
            ], $this->resource['vital_signs']),
            'weight' => array_map(fn (array $measurement) => [
                'measured_at' => $measurement['measured_at']->toISOString(),
                'weight_kg' => $measurement['weight_kg'],
                'is_estimated' => $measurement['is_estimated'],
            ], $this->resource['weight']),
            'hydration' => $this->resource['hydration'],
            'meals' => $this->resource['meals'],
        ];
    }
}
