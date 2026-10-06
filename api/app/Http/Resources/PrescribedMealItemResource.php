<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PrescribedMealItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'prescribed_meal_id' => $this->prescribed_meal_id,
            'item_description' => $this->item_description,
            'preparation_notes' => $this->preparation_notes,
            'is_substitution' => $this->is_substitution,
        ];
    }
}
