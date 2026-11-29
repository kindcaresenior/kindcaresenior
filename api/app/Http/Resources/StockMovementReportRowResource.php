<?php

namespace App\Http\Resources;

use App\Models\MedicationStockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin MedicationStockMovement */
class StockMovementReportRowResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'created_at' => $this->created_at->copy()->setTimezone($request->timezone())->toIso8601String(),
            'type' => $this->type->value,
            'medication' => ['id' => $this->medication_id, 'name' => $this->medication_name, 'dosage' => $this->medication_dosage],
            'quantity_before' => $this->quantity_before,
            'quantity_change' => $this->quantity_change,
            'quantity_after' => $this->quantity_after,
            'requested_quantity' => $this->requested_quantity,
            'stock_unit' => $this->stock_unit,
            'previous_stock_unit' => $this->previous_stock_unit,
            'lot_number' => $this->lot_number,
            'expiration_date' => $this->expiration_date?->toDateString(),
            'storage_location' => $this->storage_location_id === null ? null : [
                'id' => $this->storage_location_id,
                'name' => $this->storage_location_name,
            ],
            'medication_schedule_id' => $this->medication_schedule_id,
            'resident_name' => $this->resident_name,
            'user' => $this->user_id === null ? null : ['id' => $this->user_id, 'name' => $this->user_name],
        ];
    }
}
