<?php

namespace App\Http\Resources;

use App\Models\Resident;
use App\Services\AvatarService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ResidentEvolutionOverviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $period = $this->resource['period'];
        $summary = $this->resource['summary'];
        $peak = $summary['blood_pressure']['peak'] ?? null;
        $currentWeight = $summary['weight']['current'];

        if ($peak !== null) {
            $summary['blood_pressure']['peak'] = [
                'systolic' => $peak->systolic_pressure,
                'diastolic' => $peak->diastolic_pressure,
                'measured_at' => $peak->measured_at->toISOString(),
            ];
        }
        if ($currentWeight !== null) {
            $summary['weight']['current'] = [
                'weight_kg' => (float) $currentWeight->weight_kg,
                'bmi' => (float) $currentWeight->bmi,
                'is_estimated' => $currentWeight->is_estimated,
                'measured_at' => $currentWeight->measured_at->toISOString(),
            ];
        }

        return [
            'period' => $period->toArray(),
            'resident' => $this->resident($this->resource['resident'], $period->timezone),
            'summary' => $summary,
        ];
    }

    private function resident(Resident $resident, string $timezone): array
    {
        $birthDate = $resident->birth_date?->toDateString();
        $today = CarbonImmutable::now($timezone)->toDateString();
        $name = filled($resident->emergency_contact_name) ? $resident->emergency_contact_name : null;
        $phone = filled($resident->emergency_contact_phone) ? $resident->emergency_contact_phone : null;

        return [
            'id' => $resident->id,
            'name' => $resident->name,
            'birth_date' => $birthDate,
            'age' => $birthDate === null ? null : (int) CarbonImmutable::parse($birthDate, 'UTC')->diffInYears(CarbonImmutable::parse($today, 'UTC')),
            'room' => $resident->room,
            'wing' => $resident->wing?->only(['id', 'name']),
            'care_status' => $resident->care_status?->value,
            'photo_url' => app(AvatarService::class)->url($resident->photo_url),
            'emergency_contact' => $name === null && $phone === null ? null : ['name' => $name, 'phone' => $phone],
            'diagnoses' => $resident->healthRecords->map(fn ($record) => [
                'id' => $record->id,
                'condition' => $record->condition,
                'status' => $record->status->value,
            ])->all(),
            'allergies' => $resident->allergies->map(fn ($allergy) => [
                'id' => $allergy->id,
                'name' => $allergy->name,
                'severity' => $allergy->pivot->severity,
            ])->all(),
        ];
    }
}
