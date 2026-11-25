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
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AnthropometricMeasurementService
{
    private const HISTORY_RELATIONS = ['recorder', 'invalidator', 'replaces', 'replacedBy'];

    public function paginate(Resident $resident, User $user, string $timezone, ?string $from, ?string $to, bool $includeInvalid = false): LengthAwarePaginator
    {
        $query = $this->ordered($resident, $includeInvalid)->with(self::HISTORY_RELATIONS);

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
        $measurements = $this->ordered($resident)->with('recorder')->limit(2)->get();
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
        $measurement = $this->persistMeasurement($resident, $user, $measuredAt, $data);
        $this->auditWrite($measurement, $resident, $user, 'create');

        return $measurement;
    }

    public function invalidate(Resident $resident, User $user, AnthropometricMeasurement $measurement, string $reason, ?array $replacement): array
    {
        return DB::transaction(function () use ($resident, $user, $measurement, $reason, $replacement) {
            $now = CarbonImmutable::now('UTC');
            // Write all invalidation fields together and let only the first request transition the row.
            $updated = $resident->anthropometricMeasurements()->whereKey($measurement->id)
                ->where('status', AnthropometricStatus::Valid->value)
                ->update([
                    'status' => AnthropometricStatus::EnteredInError->value,
                    'invalidated_at' => $now,
                    'invalidated_by' => $user->id,
                    'invalidation_reason' => $reason,
                    'updated_at' => $now,
                ]);

            if ($updated === 0) {
                throw ValidationException::withMessages(['measurement' => 'The measurement has already been marked as entered in error.']);
            }

            $newMeasurement = $replacement === null ? null : $this->persistMeasurement(
                $resident, $user, $replacement['measured_at'], $replacement, $measurement,
            );

            $measurement->refresh()->load(self::HISTORY_RELATIONS);
            $newMeasurement?->load(self::HISTORY_RELATIONS);

            DB::afterCommit(function () use ($measurement, $newMeasurement, $resident, $user) {
                $this->auditWrite($measurement, $resident, $user, 'invalidate');
                if ($newMeasurement !== null) {
                    $this->auditWrite($newMeasurement, $resident, $user, 'create');
                }
            });

            return ['measurement' => $measurement, 'replacement' => $newMeasurement];
        });
    }

    private function persistMeasurement(Resident $resident, User $user, CarbonImmutable $measuredAt, array $data, ?AnthropometricMeasurement $replaces = null): AnthropometricMeasurement
    {
        $measurement = $resident->anthropometricMeasurements()->make([
            'recorded_by' => $user->id,
            'measured_at' => $measuredAt,
            'weight_kg' => $data['weight_kg'],
            'height_cm' => $data['height_cm'],
            'bmi' => round($data['weight_kg'] / ($data['height_cm'] / 100) ** 2, 1),
            'is_estimated' => $data['is_estimated'] ?? false,
            'notes' => $data['notes'] ?? null,
        ]);
        if ($replaces !== null) {
            $measurement->replaces_id = $replaces->id;
        }
        $measurement->save();
        $measurement->setRelation('recorder', $user);

        return $measurement;
    }

    private function ordered(Resident $resident, bool $includeInvalid = false): HasMany
    {
        $query = $resident->anthropometricMeasurements()->orderByDesc('measured_at')->orderByDesc('id');
        if (! $includeInvalid) {
            $query->where('status', AnthropometricStatus::Valid->value);
        }

        return $query;
    }

    private function auditWrite(AnthropometricMeasurement $measurement, Resident $resident, User $user, string $action): void
    {
        RecordModified::dispatch(AnthropometricMeasurement::class, $measurement->id, $resident->id, $user->id, $action);
    }

    private function auditRead(Resident $resident, User $user): void
    {
        RecordAccessed::dispatch(AnthropometricMeasurement::class, null, $resident->id, $user->id, 'view');
    }
}
