<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MedicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'name' => $this->name,
            'active_ingredient' => $this->active_ingredient,
            'form' => $this->form?->value,
            'stock_quantity' => $this->stock_quantity,
            'stock_unit' => $this->stock_unit,
            'minimum_stock_threshold' => $this->minimum_stock_threshold,
            'dosage' => $this->dosage,
            'storage_conditions' => $this->storage_conditions,
            'storage_location_id' => $this->storage_location_id,
            'storage_location' => new StorageLocationResource($this->whenLoaded('storageLocation')),
            'lot_number' => $this->lot_number,
            'expiration_date' => $this->expiration_date?->format('Y-m-d'),
            'prescription_type' => $this->prescription_type,
            'instructions' => $this->instructions,
            'status' => $this->status?->value,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
            'deleted_at' => $this->deleted_at?->toISO8601String(),
        ];
    }
}
