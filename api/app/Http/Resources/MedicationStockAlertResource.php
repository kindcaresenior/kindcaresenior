<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MedicationStockAlertResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'medication_id' => $this->medication_id,
            'facility_id' => $this->facility_id,
            'triggered_at' => $this->triggered_at?->toISO8601String(),
            'resolved_at' => $this->resolved_at?->toISO8601String(),
            'status' => $this->status,
            'stock_at_trigger' => $this->stock_at_trigger,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
            'medication' => $this->whenLoaded('medication'),
            'facility' => $this->whenLoaded('facility'),
        ];
    }
}
