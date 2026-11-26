<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PrescriptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'resident_id' => $this->resident_id,
            'medication_id' => $this->medication_id,
            'author_id' => $this->author_id,
            'prescribing_doctor' => $this->prescribing_doctor,
            'dosage' => $this->dosage,
            'dose_quantity' => $this->dose_quantity,
            'route' => $this->route?->value,
            'frequency_type' => $this->frequency_type?->value,
            'interval_hours' => $this->interval_hours,
            'first_dose_time' => $this->first_dose_time ? substr($this->first_dose_time, 0, 5) : null,
            'frequency_times' => $this->frequency_times,
            'start_date' => $this->start_date?->toISO8601String(),
            'end_date' => $this->end_date?->toISO8601String(),
            'instructions' => $this->instructions,
            'status' => $this->status?->value,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
            'deleted_at' => $this->deleted_at?->toISO8601String(),
            'medication' => $this->whenLoaded('medication', fn () => [
                'id' => $this->medication->id,
                'name' => $this->medication->name,
                'form' => $this->medication->form,
                'dosage' => $this->medication->dosage,
            ]),
            'resident' => $this->whenLoaded('resident', fn () => [
                'id' => $this->resident->id,
                'name' => $this->resident->name,
                'room' => $this->resident->room,
            ]),
        ];
    }
}
