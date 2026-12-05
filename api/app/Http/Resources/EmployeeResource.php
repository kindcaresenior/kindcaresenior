<?php

namespace App\Http\Resources;

use App\Services\AvatarService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EmployeeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'name' => $this->name,
            'email' => $this->email,
            'cpf' => $this->cpf,
            'phone' => $this->phone,
            'birth_date' => $this->birth_date?->format('Y-m-d'),
            'admission_date' => $this->admission_date?->format('Y-m-d'),
            'position' => $this->position ? [
                'id' => $this->position->id,
                'name' => $this->position->name,
                'code' => $this->position->code?->value,
            ] : null,
            'status' => $this->status?->value,
            'registry' => $this->registry,
            'wing' => $this->wing ? [
                'id' => $this->wing->id,
                'name' => $this->wing->name,
                'type' => $this->wing->type?->value,
                'floor' => $this->wing->floor,
            ] : null,
            'facility_id' => $this->facility_id,
            'photo_url' => app(AvatarService::class)->url($this->photo_url),
            'access' => $this->relationLoaded('user') && $this->user ? [
                'id' => $this->user->id,
                'email' => $this->user->email,
                'role' => $this->user->orderedRoleNames()->first(),
                'status' => $this->user->status?->value,
            ] : null,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
