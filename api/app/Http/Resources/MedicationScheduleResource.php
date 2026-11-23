<?php

namespace App\Http\Resources;

use App\Services\SystemSettingsService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MedicationScheduleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        if (! $request->attributes->has('medication_early_minutes')) {
            $request->attributes->set('medication_early_minutes', app(SystemSettingsService::class)->all()['medication_early_minutes']);
        }

        return [
            'id' => $this->id,
            'prescription_id' => $this->prescription_id,
            'resident_id' => $this->resident_id,
            'medication_id' => $this->medication_id,
            'dose_quantity' => $this->dose_quantity,
            'administrable_at' => $this->scheduled_at?->copy()->subMinutes($request->attributes->get('medication_early_minutes'))->toISO8601String(),
            'scheduled_at' => $this->scheduled_at?->toISO8601String(),
            'status' => $this->status,
            'administered_at' => $this->administered_at?->toISO8601String(),
            'administered_by' => $this->administered_by,
            'notes' => $this->notes,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
            'resident' => $this->whenLoaded('resident'),
            'medication' => $this->whenLoaded('medication'),
            'prescription' => $this->whenLoaded('prescription'),
        ];
    }
}
