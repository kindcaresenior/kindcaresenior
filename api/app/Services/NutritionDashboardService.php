<?php

namespace App\Services;

use App\Enums\IngestionStatus;
use App\Enums\ResidentStatus;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Support\IngestionAcceptance;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * "Today" and the 15:00 hydration cut-off follow the system time zone
 * (SystemSettingsService), not the server clock (UTC): the day bounds are
 * computed locally and converted to UTC for the queries.
 */
class NutritionDashboardService
{
    public function __construct(private readonly SystemSettingsService $settings) {}

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: CarbonImmutable} local now, start and end of the local day in UTC */
    private function localDay(): array
    {
        $now = CarbonImmutable::now($this->settings->timezone());
        $start = $now->startOfDay();

        return [$now, $start->utc(), $start->addDay()->utc()];
    }

    public function getKpis(int $facilityId): array
    {
        [, $dayStart, $dayEnd] = $this->localDay();

        $statusCounts = MealIngestionLog::query()
            ->where('facility_id', $facilityId)
            ->where('recorded_at', '>=', $dayStart)
            ->where('recorded_at', '<', $dayEnd)
            ->selectRaw('ingestion_status, COUNT(*) as total')
            ->groupBy('ingestion_status')
            ->pluck('total', 'ingestion_status');

        $mealsServedToday = (int) $statusCounts->sum();
        $weightedSum = 0;

        foreach ($statusCounts as $status => $count) {
            $weightedSum += $this->acceptanceWeight((string) $status) * (int) $count;
        }

        return [
            'total_active_residents' => Resident::query()
                ->where('facility_id', $facilityId)
                ->where('status', ResidentStatus::Active->value)
                ->count(),
            'prescriptions_active_count' => NutritionalPrescription::query()
                ->where('facility_id', $facilityId)
                ->where('is_active', true)
                ->distinct()
                ->count('resident_id'),
            'meals_served_today' => $mealsServedToday,
            'average_acceptance_percentage' => $mealsServedToday > 0
                ? round($weightedSum / $mealsServedToday, 2)
                : 0.0,
        ];
    }

    public function getAlerts(int $facilityId): array
    {
        return [
            'low_intake' => $this->lowIntakeAlerts($facilityId),
            'hydration_risk' => $this->hydrationRiskAlerts($facilityId),
            'incidents' => $this->incidentsToday($facilityId),
        ];
    }

    private function lowIntakeAlerts(int $facilityId): array
    {
        $rows = MealIngestionLog::query()
            ->where('facility_id', $facilityId)
            ->where('recorded_at', '>=', now()->subDay())
            ->whereIn('ingestion_status', [
                IngestionStatus::REFUSED->value,
                IngestionStatus::MINIMAL_25->value,
            ])
            ->selectRaw('resident_id, COUNT(*) as qualifying_records')
            ->groupBy('resident_id')
            ->havingRaw('COUNT(*) >= 2')
            ->get();

        if ($rows->isEmpty()) {
            return [];
        }

        $residents = Resident::query()
            ->where('facility_id', $facilityId)
            ->whereIn('id', $rows->pluck('resident_id'))
            ->get(['id', 'name', 'room'])
            ->keyBy('id');

        return $rows
            ->map(fn ($row) => [
                'resident_id' => (int) $row->resident_id,
                'resident_name' => $residents->get((int) $row->resident_id)?->name,
                'room' => $residents->get((int) $row->resident_id)?->room,
                'qualifying_records' => (int) $row->qualifying_records,
            ])
            ->sortByDesc('qualifying_records')
            ->values()
            ->all();
    }

    private function hydrationRiskAlerts(int $facilityId): array
    {
        [$now, $dayStart, $dayEnd] = $this->localDay();

        if ($now->hour < 15) {
            return [];
        }

        $targets = NutritionalPrescription::query()
            ->where('facility_id', $facilityId)
            ->where('is_active', true)
            ->whereNotNull('hydration_target_ml')
            ->where('hydration_target_ml', '>', 0)
            ->get(['resident_id', 'hydration_target_ml'])
            ->groupBy(fn (NutritionalPrescription $prescription) => (int) $prescription->resident_id)
            ->map(fn (Collection $prescriptions) => (int) $prescriptions->max('hydration_target_ml'));

        if ($targets->isEmpty()) {
            return [];
        }

        $totals = HydrationLog::query()
            ->where('facility_id', $facilityId)
            ->where('recorded_at', '>=', $dayStart)
            ->where('recorded_at', '<', $dayEnd)
            ->selectRaw('resident_id, SUM(amount_ml) as total_ml')
            ->groupBy('resident_id')
            ->pluck('total_ml', 'resident_id')
            ->map(fn ($total) => (int) $total);

        $residents = Resident::query()
            ->where('facility_id', $facilityId)
            ->where('status', ResidentStatus::Active->value)
            ->whereIn('id', $targets->keys())
            ->get(['id', 'name', 'room']);

        $alerts = [];

        foreach ($residents as $resident) {
            $target = (int) $targets->get((int) $resident->id);
            $total = (int) ($totals->get((int) $resident->id) ?? 0);

            if ($total < $target * 0.6) {
                $alerts[] = [
                    'resident_id' => $resident->id,
                    'resident_name' => $resident->name,
                    'room' => $resident->room,
                    'hydration_target_ml' => $target,
                    'total_ml_today' => $total,
                    'percentage' => round(($total / $target) * 100, 1),
                ];
            }
        }

        usort($alerts, fn (array $a, array $b) => $a['percentage'] <=> $b['percentage']);

        return $alerts;
    }

    private function incidentsToday(int $facilityId): array
    {
        [, $dayStart, $dayEnd] = $this->localDay();

        return MealIngestionLog::query()
            ->where('facility_id', $facilityId)
            ->where('has_incident', true)
            ->where('recorded_at', '>=', $dayStart)
            ->where('recorded_at', '<', $dayEnd)
            ->with('resident:id,name,room')
            ->orderByDesc('recorded_at')
            ->get()
            ->map(fn (MealIngestionLog $log) => [
                'meal_ingestion_log_id' => $log->id,
                'resident_id' => $log->resident_id,
                'resident_name' => $log->resident?->name,
                'room' => $log->resident?->room,
                'incident_type' => $log->incident_type,
                'notes' => $log->notes,
                'recorded_at' => $log->recorded_at->toIso8601String(),
            ])
            ->values()
            ->all();
    }

    private function acceptanceWeight(string $status): int
    {
        return IngestionAcceptance::weight($status);
    }
}
