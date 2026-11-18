<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Services\AvatarService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class StaffMemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $employee = $this->employee;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'photo_url' => app(AvatarService::class)->url($this->photo_url ?? $employee?->photo_url),
            'roles' => $this->roles->pluck('name')->values(),
            'employee' => $employee ? [
                'id' => $employee->id,
                'position' => $employee->position?->name,
                'registry' => $employee->registry,
            ] : null,
        ];
    }
}
