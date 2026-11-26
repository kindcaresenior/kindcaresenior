<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PrescribedMealResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nutritional_prescription_id' => $this->nutritional_prescription_id,
            'meal_type' => $this->meal_type?->value,
            'scheduled_time' => $this->scheduled_time,
            'caregiver_instructions' => $this->caregiver_instructions,
            'items' => $this->whenLoaded('items', fn () => PrescribedMealItemResource::collection($this->items)),
        ];
    }
}
