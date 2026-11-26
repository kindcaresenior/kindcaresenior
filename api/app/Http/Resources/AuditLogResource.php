<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AuditLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'action' => $this->action,
            'model_type' => $this->model_type,
            'user' => $this->whenLoaded('user', function () {
                return $this->user ? [
                    'id' => $this->user->id,
                    'name' => $this->user->name,
                    'role' => $this->user->roles->pluck('name')->first(),
                ] : null;
            }),
            'resident' => $this->whenLoaded('resident', function () {
                return $this->resident ? ['id' => $this->resident->id, 'name' => $this->resident->name] : null;
            }),
            'created_at' => $this->created_at?->toISO8601String(),
        ];
    }
}
