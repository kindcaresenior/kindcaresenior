<?php

namespace App\Http\Resources;

use App\Services\AvatarService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'facility_id' => $this->facility_id,
            'status' => $this->status?->value,
            'photo_url' => app(AvatarService::class)->url($this->photo_url),
            'roles' => $this->roles->pluck('name'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
