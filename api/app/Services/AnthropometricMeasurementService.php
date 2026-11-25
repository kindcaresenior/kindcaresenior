<?php

namespace App\Services;

use App\Enums\AnthropometricStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AnthropometricMeasurement;
use App\Models\Resident;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AnthropometricMeasurementService
{
    public function paginate(Resident $resident, User $user, string $timezone, ?string $from, ?string $to): LengthAwarePaginator
    {
        $query = $this->orderedValid($resident);

        if ($from !== null) {
            $query->where('measured_at', '>=', CarbonImmutable::createFromFormat('!Y-m-d', $from, $timezone)->utc());
        }

        if ($to !== null) {
            $end = CarbonImmutable::createFromFormat('!Y-m-d', $to, $timezone)->addDay()->startOfDay()->utc();
            $query->where('measured_at', '<', $end);
        }

        $measurements = $query->paginate(15)->withQueryString();
        $this->auditRead($resident, $user);

        return $measurements;
    }

    public function latest(Resident $resident, User $user): ?array
    {
        $measurements = $this->orderedValid($resident)->limit(2)->get();
        $this->auditRead($resident, $user);

        $current = $measurements->get(0);
        if ($current === null) {
            return null;
        }

        $previous = $measurements->get(1);
        $change = null;

        if ($previous !== null) {
            $difference = round($current->weight_kg - $previous->weight_kg, 1);
            $change = [
                'weight_kg' => $difference,
                'percent' => round($difference / $previous->weight_kg * 100, 1),
            ];
        }

        return ['current' => $current, 'previous' => $previous, 'change' => $change];
    }

    public function create(Resident $resident, User $user, CarbonImmutable $measuredAt, array $data): AnthropometricMeasurement
    {
        $measurement = $resident->anthropometricMeasurements()->create([
            'recorded_by' => $user->id,
            'measured_at' => $measuredAt,
            'weight_kg' => $data['weight_kg'],
            'height_cm' => $data['height_cm'],
            'bmi' => round($data['weight_kg'] / ($data['height_cm'] / 100) ** 2, 1),
            'is_estimated' => $data['is_estimated'] ?? false,
            'notes' => $data['notes'] ?? null,
        ]);
        $measurement->setRelation('recorder', $user);

        RecordModified::dispatch(AnthropometricMeasurement::class, $measurement->id, $resident->id, $user->id, 'create');

        return $measurement;
    }

    private function orderedValid(Resident $resident): HasMany
    {
        return $resident->anthropometricMeasurements()->with('recorder')
            ->where('status', AnthropometricStatus::Valid->value)
            ->orderByDesc('measured_at')->orderByDesc('id');
    }

    private function auditRead(Resident $resident, User $user): void
    {
        RecordAccessed::dispatch(AnthropometricMeasurement::class, null, $resident->id, $user->id, 'view');
    }
}
