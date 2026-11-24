<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class NursingEvolutionReportRowResource extends JsonResource
{
    public function toArray($request): array
    {
        $vital = $this->resource->vitalSign;

        return [
            'id' => $this->id,
            'recorded_at' => $this->recorded_at->copy()->setTimezone($request->timezone())->toIso8601String(),
            'shift' => $this->shift,
            'resident' => ['id' => $this->resident->id, 'name' => $this->resident->name],
            'author' => $this->author ? ['id' => $this->author->id, 'name' => $this->author->name] : null,
            'note' => $this->note,
            'vital_signs' => $vital && ! $vital->trashed() ? new VitalSignResource($vital) : null,
            'vital_signs_status' => $this->resource->vitalSignsStatus(),
        ];
    }
}
