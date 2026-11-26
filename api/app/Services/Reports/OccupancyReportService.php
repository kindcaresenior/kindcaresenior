<?php

namespace App\Services\Reports;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Models\Resident;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/**
 * Occupancy & resident profile report (TASK-312).
 *
 * Note: the model has no bed capacity, so no occupancy rate is invented.
 * Residents may have an optional wing (TASK-711), but this report does not
 * group by wing.
 */
class OccupancyReportService
{
    /** Age buckets used by `by_age_range` (kept stable for the frontend). */
    private const AGE_RANGES = ['0-59', '60-69', '70-79', '80-89', '90+'];

    public function build(int $facilityId, Carbon $from, Carbon $to): array
    {
        // Soft-deleted residents are excluded by the model's global scope.
        $residents = Resident::query()
            ->where('facility_id', $facilityId)
            ->orderBy('room')
            ->orderBy('name')
            ->get();

        $rows = $residents
            ->map(fn (Resident $resident) => $this->row($resident, $to))
            ->values()
            ->all();

        return [
            'period' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'summary' => [
                'active_now' => $residents
                    ->filter(fn (Resident $r) => $r->status === ResidentStatus::Active)
                    ->count(),
                'admitted' => $residents
                    ->filter(fn (Resident $r) => $this->within($r->admission_date, $from, $to))
                    ->count(),
                'discharged' => $residents
                    ->filter(fn (Resident $r) => $this->within($r->discharge_date, $from, $to))
                    ->count(),
                'by_status' => $this->counts(
                    $residents,
                    'status',
                    fn (Resident $r) => $r->status?->value,
                    ResidentStatus::values(),
                ),
            ],
            'by_care_status' => $this->counts(
                $residents,
                'care_status',
                fn (Resident $r) => $r->care_status?->value,
                ResidentCareStatus::values(),
            ),
            'by_age_range' => $this->ageRanges($rows),
            'rows' => $rows,
        ];
    }

    /** CSV columns follow the contract in the task; headers are English. */
    public function csvRows(int $facilityId, Carbon $from, Carbon $to): iterable
    {
        return Resident::query()
            ->where('facility_id', $facilityId)
            ->orderBy('room')
            ->orderBy('name')
            ->lazy()
            ->map(fn (Resident $resident) => $this->row($resident, $to))
            ->map(fn (array $row) => [
                $row['resident_id'],
                $row['name'],
                $row['room'],
                $row['status'],
                $row['care_status'],
                $row['birth_date'],
                $row['age'],
                $row['admission_date'],
                $row['discharge_date'],
            ]);
    }

    private function row(Resident $resident, Carbon $to): array
    {
        return [
            'resident_id' => $resident->id,
            'name' => $resident->name,
            'room' => $resident->room,
            'status' => $resident->status?->value,
            'care_status' => $resident->care_status?->value,
            'birth_date' => $resident->birth_date?->toDateString(),
            'age' => $this->ageAt($resident->birth_date, $to),
            'admission_date' => $resident->admission_date?->toDateString(),
            'discharge_date' => $resident->discharge_date?->toDateString(),
        ];
    }

    /** Completed years at the end of the period; null without a birth date. */
    private function ageAt(?Carbon $birthDate, Carbon $to): ?int
    {
        if ($birthDate === null) {
            return null;
        }

        return (int) $birthDate->diffInYears($to, absolute: true);
    }

    private function within(?Carbon $date, Carbon $from, Carbon $to): bool
    {
        if ($date === null) {
            return false;
        }

        return $date->gte($from) && $date->lte($to);
    }

    /**
     * @param  Collection<int, Resident>  $residents
     * @param  callable(Resident): ?string  $keyOf
     * @param  array<int, string>  $order
     * @return array<int, array<string, int|string>>
     */
    private function counts(Collection $residents, string $label, callable $keyOf, array $order): array
    {
        $tally = [];

        foreach ($residents as $resident) {
            $key = $keyOf($resident);
            if ($key === null) {
                continue;
            }
            $tally[$key] = ($tally[$key] ?? 0) + 1;
        }

        $counts = [];
        foreach ($order as $key) {
            if (isset($tally[$key])) {
                $counts[] = [$label => $key, 'count' => $tally[$key]];
            }
        }

        return $counts;
    }

    /**
     * @param  array<int, array{age: int|null}>  $rows
     * @return array<int, array{range: string, count: int}>
     */
    private function ageRanges(array $rows): array
    {
        $buckets = array_fill_keys(self::AGE_RANGES, 0);

        foreach ($rows as $row) {
            $age = $row['age'];
            if ($age === null) {
                continue;
            }

            $buckets[$this->rangeOf($age)]++;
        }

        return array_map(
            fn (string $range) => ['range' => $range, 'count' => $buckets[$range]],
            self::AGE_RANGES,
        );
    }

    private function rangeOf(int $age): string
    {
        return match (true) {
            $age < 60 => '0-59',
            $age < 70 => '60-69',
            $age < 80 => '70-79',
            $age < 90 => '80-89',
            default => '90+',
        };
    }
}
