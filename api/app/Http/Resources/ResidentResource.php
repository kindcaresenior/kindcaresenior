<?php

namespace App\Http\Resources;

use App\Services\AvatarService;
use App\Services\SystemSettingsService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ResidentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $data = [
            'id' => $this->id,
            'facility_id' => $this->facility_id,
            'name' => $this->name,
            'birth_date' => $this->birth_date?->toISO8601String(),
            'admission_date' => $this->admission_date?->toISO8601String(),
            'discharge_date' => $this->discharge_date?->toISO8601String(),
            // In the system time zone, so its first 16 characters are the
            // wall-clock time a form field shows and sends back.
            'discharged_at' => $this->discharged_at?->copy()->setTimezone(app(SystemSettingsService::class)->timezone())->toIso8601String(),
            'cpf' => $this->cpf,
            'room' => $this->room,
            'wing' => $this->wing ? [
                'id' => $this->wing->id,
                'name' => $this->wing->name,
                'type' => $this->wing->type?->value,
                'floor' => $this->wing->floor,
            ] : null,
            'status' => $this->status?->value,
            'care_status' => $this->care_status?->value,
            'photo_url' => app(AvatarService::class)->url($this->photo_url),
            'emergency_contact_name' => $this->emergency_contact_name,
            'emergency_contact_phone' => $this->emergency_contact_phone,
            'created_at' => $this->created_at?->toISO8601String(),
            'updated_at' => $this->updated_at?->toISO8601String(),
        ];

        if ($request->user()?->hasRole('admin')) {
            $data['deleted_at'] = $this->deleted_at?->toISO8601String();
        }

        return $data;
    }
}
