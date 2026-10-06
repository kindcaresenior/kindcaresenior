<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NutritionalPrescriptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'resident_id' => $this->resident_id,
            'dietitian_id' => $this->dietitian_id,
            'diet_type' => $this->diet_type?->value,
            'route' => $this->route?->value,
            'thickening_level' => $this->thickening_level?->value,
            'caloric_target_kcal' => $this->caloric_target_kcal,
            'hydration_target_ml' => $this->hydration_target_ml,
            'valid_from' => $this->valid_from?->toISO8601String(),
            'valid_until' => $this->valid_until?->toISO8601String(),
            'is_active' => $this->is_active,
            'notes' => $this->notes,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
            'deleted_at' => $this->deleted_at?->toISO8601String(),
            'resident' => $this->whenLoaded('resident', fn () => [
                'id' => $this->resident->id,
                'name' => $this->resident->name,
                'room' => $this->resident->room,
            ]),
            'dietitian' => $this->whenLoaded('dietitian', fn () => [
                'id' => $this->dietitian->id,
                'name' => $this->dietitian->name,
                'email' => $this->dietitian->email,
            ]),
            'meals' => $this->whenLoaded('prescribedMeals', fn () => PrescribedMealResource::collection($this->prescribedMeals->load('items'))->toArray($request)),
        ];
    }
}
