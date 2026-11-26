<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MealIngestionLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'resident_id' => $this->resident_id,
            'prescribed_meal_id' => $this->prescribed_meal_id,
            'logged_by_user_id' => $this->logged_by_user_id,
            'ingestion_status' => $this->ingestion_status?->value,
            'notes' => $this->notes,
            'has_incident' => $this->has_incident,
            'incident_type' => $this->incident_type,
            'recorded_at' => $this->recorded_at?->toISOString(),
        ];
    }
}
