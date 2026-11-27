<?php

namespace App\Services\Reports;

use App\Enums\DietType;
use App\Enums\IngestionStatus;
use App\Enums\MealType;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Services\SystemSettingsService;
use App\Support\IngestionAcceptance;
use App\Support\LocalDateRange;
use Carbon\Carbon;
use Carbon\CarbonImmutable;

/**
 * Nutrition acceptance & hydration report (TASK-312).
 *
 * Meal acceptance reuses the exact weights of NutritionDashboardService via
 * App\Support\IngestionAcceptance. Logs of soft-deleted residents are excluded
 * (same LGPD posture as the occupancy report). Records without a prescribed
 * meal still count toward the summary but never appear in by_meal_type or
 * by_diet_type; applying a diet/meal filter excludes them entirely because they
 * cannot match. Hydration is a separate stream: diet/meal filters do not apply.
 *
 * The period is made of civil dates in the system time zone (TASK-728d): logs
 * count from the local midnight of `from` up to, not including, the local
 * midnight after `to`, and hydration days are local calendar dates.
 */
class NutritionReportService
{
    /** Residents below this share of their daily hydration target are flagged. */
    private const HYDRATION_FLAG_THRESHOLD = 60.0;

    public function build(int $facilityId, LocalDateRange $period, ?string $dietType = null, ?string $mealType = null): array
    {
        $byResident = [];

        $summary = $this->aggregateMeals($facilityId, $period, $dietType, $mealType, $byResident);
        $hydration = $this->aggregateHydration($facilityId, $period, $byResident);

        $targets = $this->lastDayHydrationTargets($facilityId, $period, array_keys($byResident));

        foreach ($byResident as $residentId => $row) {
            $target = $targets[$residentId] ?? null;
            $byResident[$residentId]['hydration_target_ml'] = $target;
            $byResident[$residentId]['hydration_percentage'] = $this->hydrationPercentage(
                $row['hydration_ml_total'],
                count($row['hydration_days_keys']),
                $target,
            );
        }

        return [
            'period' => [
                'from' => $period->from,
                'to' => $period->to,
            ],
            'summary' => [
                'meals_logged' => $summary['meals_logged'],
                'residents_with_intake' => $summary['residents_with_intake'],
                'average_acceptance_percentage' => $summary['average_acceptance_percentage'],
                'refusals' => $summary['refusals'],
                'incidents' => $summary['incidents'],
                'hydration_ml_total' => $hydration['total_ml'],
                'residents_below_hydration_target' => $this->countBelowTarget($byResident),
            ],
            'by_meal_type' => $this->orderedMealTypes($summary['by_meal_type']),
            'by_diet_type' => $this->orderedDietTypes($summary['by_diet_type']),
            'by_resident' => $this->finalizeResidents($byResident),
        ];
    }

    /** CSV rows mirror `by_resident` (bounded by the resident count). */
    public function csvRows(int $facilityId, LocalDateRange $period, ?string $dietType = null, ?string $mealType = null): array
    {
        return array_map(
            fn (array $row) => [
                $row['resident_id'],
                $row['name'],
                $row['room'],
                $row['meals_logged'],
                $row['average_acceptance_percentage'],
                $row['refusals'],
                $row['incidents'],
                $row['hydration_ml_total'],
                $row['hydration_days'],
                $row['hydration_target_ml'],
                $row['hydration_percentage'],
            ],
            $this->build($facilityId, $period, $dietType, $mealType)['by_resident'],
        );
    }

    /**
     * Fills $byResident in place (by reference) and returns the summary slices.
     *
     * @param  array<int, array>  $byResident
     * @return array{meals_logged: int, residents_with_intake: int, average_acceptance_percentage: float|null, refusals: int, incidents: int, by_meal_type: array, by_diet_type: array}
     */
    private function aggregateMeals(int $facilityId, LocalDateRange $period, ?string $dietType, ?string $mealType, array &$byResident): array
    {
        $total = 0;
        $weightedSum = 0;
        $refusals = 0;
        $incidents = 0;
        $byMealType = [];
        $byDietType = [];

        MealIngestionLog::query()
            ->where('facility_id', $facilityId)
            ->where('recorded_at', '>=', $period->startUtc)
            ->where('recorded_at', '<', $period->endUtc)
            ->whereHas('resident')
            ->with(['prescribedMeal.nutritionalPrescription', 'resident:id,name,room'])
            ->lazy()
            ->each(function (MealIngestionLog $log) use (
                &$total, &$weightedSum, &$refusals, &$incidents, &$byMealType, &$byDietType, &$byResident,
                $dietType, $mealType,
            ): void {
                $prescribedMeal = $log->prescribedMeal;
                $prescription = $prescribedMeal?->nutritionalPrescription;

                $matchesDiet = $dietType === null || ($prescription?->diet_type?->value ?? null) === $dietType;
                $matchesMeal = $mealType === null || ($prescribedMeal?->meal_type?->value ?? null) === $mealType;

                if (! $matchesDiet || ! $matchesMeal) {
                    return;
                }

                $weight = IngestionAcceptance::weight($log->ingestion_status->value);

                $total++;
                $weightedSum += $weight;

                if ($log->ingestion_status === IngestionStatus::REFUSED) {
                    $refusals++;
                }

                if ($log->has_incident) {
                    $incidents++;
                }

                if ($prescribedMeal !== null) {
                    $mealKey = $prescribedMeal->meal_type->value;
                    $byMealType[$mealKey]['count'] = ($byMealType[$mealKey]['count'] ?? 0) + 1;
                    $byMealType[$mealKey]['weighted'] = ($byMealType[$mealKey]['weighted'] ?? 0) + $weight;
                }

                if ($prescription !== null) {
                    $dietKey = $prescription->diet_type->value;
                    $byDietType[$dietKey]['count'] = ($byDietType[$dietKey]['count'] ?? 0) + 1;
                    $byDietType[$dietKey]['weighted'] = ($byDietType[$dietKey]['weighted'] ?? 0) + $weight;
                }

                $this->accumulateResident($byResident, $log, $weight);
            });

        return [
            'meals_logged' => $total,
            'residents_with_intake' => count(array_filter(
                $byResident,
                fn (array $row) => $row['meals_logged'] > 0,
            )),
            'average_acceptance_percentage' => $total > 0 ? round($weightedSum / $total, 2) : null,
            'refusals' => $refusals,
            'incidents' => $incidents,
            'by_meal_type' => $byMealType,
            'by_diet_type' => $byDietType,
        ];
    }

    /**
     * Fills $byResident hydration fields in place and returns the facility total.
     *
     * @param  array<int, array>  $byResident
     * @return array{total_ml: int}
     */
    private function aggregateHydration(int $facilityId, LocalDateRange $period, array &$byResident): array
    {
        $totalMl = 0;

        HydrationLog::query()
            ->where('facility_id', $facilityId)
            ->where('recorded_at', '>=', $period->startUtc)
            ->where('recorded_at', '<', $period->endUtc)
            ->whereHas('resident')
            ->lazy()
            ->each(function (HydrationLog $log) use (&$totalMl, &$byResident, $period): void {
                $residentId = $log->resident_id;
                $amount = (int) $log->amount_ml;

                $totalMl += $amount;

                if (! isset($byResident[$residentId])) {
                    $byResident[$residentId] = $this->emptyResident($log->resident_id, $log->resident?->name, $log->resident?->room);
                }

                $byResident[$residentId]['hydration_ml_total'] += $amount;
                $byResident[$residentId]['hydration_days_keys'][$period->localDate($log->recorded_at)] = true;
            });

        return ['total_ml' => $totalMl];
    }

    /**
     * Hydration target of the nutrition report's last local day (TASK-728d),
     * from the eligible prescription most recent by valid_from.
     *
     * - `valid_from` is a start DATE (its UTC date, TASK-727a), read as a local
     *   calendar day: eligible when that date is on or before `to`.
     * - `valid_until` is an exclusive instant: when set, it must fall after the
     *   local start of `to` and after the local start of the prescription itself,
     *   so one closed before taking effect is never chosen.
     * - `is_active` is not used: the report is historical.
     * - Ties on valid_from (a replacement on the same day) go to the version
     *   created last.
     *
     * @param  array<int, mixed>  $residentIds
     * @return array<int, int|null>
     */
    private function lastDayHydrationTargets(int $facilityId, LocalDateRange $period, array $residentIds): array
    {
        if ($residentIds === []) {
            return [];
        }

        // valid_from's UTC date <= to  <=>  valid_from < (to + 1 day) 00:00 UTC.
        $afterLastDate = CarbonImmutable::createFromFormat('!Y-m-d', $period->to, 'UTC')->addDay();

        return NutritionalPrescription::query()
            ->where('facility_id', $facilityId)
            ->whereIn('resident_id', $residentIds)
            ->where('valid_from', '<', $afterLastDate)
            ->get()
            ->groupBy('resident_id')
            ->map(fn ($prescriptions) => $prescriptions
                ->filter(function (NutritionalPrescription $p) use ($period): bool {
                    if ($p->valid_until === null) {
                        return true;
                    }
                    $ownStart = SystemSettingsService::dayBounds(
                        $p->valid_from->copy()->utc()->toDateString(),
                        $period->timezone,
                    )['start'];

                    return $p->valid_until->gt($period->lastDayStartUtc) && $p->valid_until->gt($ownStart);
                })
                // A replacement on the same start date ties on valid_from: the
                // version created last wins (created_at, then id).
                ->sortByDesc(fn (NutritionalPrescription $p) => [
                    $p->valid_from->getTimestamp(),
                    $p->created_at?->getTimestamp() ?? 0,
                    $p->id,
                ])
                ->first()?->hydration_target_ml)
            ->all();
    }

    /**
     * Prescription in force at the end of the period, most recent by valid_from.
     * Used by the resident evolution report; the nutrition report has its own
     * local-day selection (lastDayHydrationTargets).
     *
     * `is_active` is deliberately not used: it reflects the CURRENT state, so a
     * prescription replaced after the period would vanish from a historical
     * report. The valid_from/valid_until window is what describes the period.
     * `valid_until` is compared with the start of the last day so a date-only
     * value ("valid until 2026-05-31") still counts for a period ending that day.
     * `$to` may carry a local time zone (resident evolution report): the query
     * binding is converted to UTC, the storage zone, because Laravel formats a
     * Carbon binding in its own zone; the start of the last day stays local.
     *
     * @param  array<int, mixed>  $residentIds
     * @return array<int, int|null>
     */
    public function hydrationTargets(int $facilityId, Carbon $to, array $residentIds): array
    {
        if ($residentIds === []) {
            return [];
        }

        $lastDay = $to->copy()->startOfDay();

        return NutritionalPrescription::query()
            ->where('facility_id', $facilityId)
            ->whereIn('resident_id', $residentIds)
            ->where('valid_from', '<=', $to->copy()->utc())
            ->get()
            ->groupBy('resident_id')
            ->map(function ($prescriptions) use ($lastDay) {
                return $prescriptions
                    ->filter(fn (NutritionalPrescription $p) => $p->valid_until === null || $p->valid_until->gte($lastDay))
                    ->sortByDesc('valid_from')
                    ->first()?->hydration_target_ml;
            })
            ->all();
    }

    /** @return array<int, array> */
    private function orderedMealTypes(array $groups): array
    {
        $rows = [];

        foreach (MealType::values() as $mealType) {
            if (! isset($groups[$mealType])) {
                continue;
            }

            $rows[] = [
                'meal_type' => $mealType,
                'count' => $groups[$mealType]['count'],
                'average_acceptance_percentage' => round($groups[$mealType]['weighted'] / $groups[$mealType]['count'], 2),
            ];
        }

        return $rows;
    }

    /** @return array<int, array> */
    private function orderedDietTypes(array $groups): array
    {
        $rows = [];

        foreach (DietType::values() as $dietType) {
            if (! isset($groups[$dietType])) {
                continue;
            }

            $rows[] = [
                'diet_type' => $dietType,
                'count' => $groups[$dietType]['count'],
                'average_acceptance_percentage' => round($groups[$dietType]['weighted'] / $groups[$dietType]['count'], 2),
            ];
        }

        return $rows;
    }

    /** @param  array<int, array>  $byResident */
    private function finalizeResidents(array $byResident): array
    {
        $rows = array_map(function (array $row) {
            $row['average_acceptance_percentage'] = $row['meals_logged'] > 0
                ? round($row['weighted_sum'] / $row['meals_logged'], 2)
                : null;
            $row['hydration_days'] = count($row['hydration_days_keys']);
            unset($row['weighted_sum'], $row['hydration_days_keys']);

            return $row;
        }, $byResident);

        usort($rows, fn (array $a, array $b) => [$a['name'], $a['resident_id']] <=> [$b['name'], $b['resident_id']]);

        return $rows;
    }

    /** @param  array<int, array>  $byResident */
    private function countBelowTarget(array $byResident): int
    {
        return count(array_filter(
            $byResident,
            fn (array $row) => $row['hydration_percentage'] !== null
                && $row['hydration_percentage'] < self::HYDRATION_FLAG_THRESHOLD,
        ));
    }

    private function hydrationPercentage(int $totalMl, int $days, ?int $targetMl): ?float
    {
        if ($targetMl === null || $targetMl <= 0 || $days <= 0) {
            return null;
        }

        return round((($totalMl / $days) / $targetMl) * 100, 2);
    }

    /** @param  array<int, array>  $byResident */
    private function accumulateResident(array &$byResident, MealIngestionLog $log, int $weight): void
    {
        $residentId = $log->resident_id;

        if (! isset($byResident[$residentId])) {
            $byResident[$residentId] = $this->emptyResident($log->resident_id, $log->resident?->name, $log->resident?->room);
        }

        $byResident[$residentId]['meals_logged']++;
        $byResident[$residentId]['weighted_sum'] += $weight;

        if ($log->ingestion_status === IngestionStatus::REFUSED) {
            $byResident[$residentId]['refusals']++;
        }

        if ($log->has_incident) {
            $byResident[$residentId]['incidents']++;
        }
    }

    /** @return array{resident_id: int, name: string|null, room: string|null, meals_logged: int, weighted_sum: int, refusals: int, incidents: int, hydration_ml_total: int, hydration_days_keys: array, hydration_target_ml: int|null, hydration_percentage: float|null} */
    private function emptyResident(int $residentId, ?string $name, ?string $room): array
    {
        return [
            'resident_id' => $residentId,
            'name' => $name,
            'room' => $room,
            'meals_logged' => 0,
            'weighted_sum' => 0,
            'refusals' => 0,
            'incidents' => 0,
            'hydration_ml_total' => 0,
            'hydration_days_keys' => [],
            'hydration_target_ml' => null,
            'hydration_percentage' => null,
        ];
    }
}
