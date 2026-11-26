<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class HealthRecordResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'resident_id' => $this->resident_id,
            'author_id' => $this->author_id,
            'category' => $this->category?->value,
            'condition' => $this->condition,
            'description' => $this->description,
            'diagnosed_at' => $this->diagnosed_at?->toISO8601String(),
            'status' => $this->status?->value,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
            'deleted_at' => $this->whenNotNull($this->deleted_at?->toISO8601String()),
        ];
    }
}
