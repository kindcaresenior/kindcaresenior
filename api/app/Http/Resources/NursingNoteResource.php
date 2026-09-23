<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class NursingNoteResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'resident_id' => $this->resident_id,
            'author_id' => $this->author_id,
            'author' => $this->resource->relationLoaded('author') && $this->resource->author
                ? [
                    'id' => $this->resource->author->id,
                    'name' => $this->resource->author->name,
                ]
                : null,
            'note' => $this->note,
            'shift' => $this->shift,
            'recorded_at' => $this->recorded_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->deleted_at,
        ];
    }
}
