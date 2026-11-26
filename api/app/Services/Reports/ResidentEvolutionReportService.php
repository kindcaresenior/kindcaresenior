<?php

namespace App\Services\Reports;

use App\Enums\AnthropometricStatus;
use App\Enums\HealthRecordCategory;
use App\Enums\HealthRecordStatus;
use App\Enums\IngestionStatus;
use App\Enums\MealType;
use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Events\RecordAccessed;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\MedicationSchedule;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Support\IngestionAcceptance;
use App\Support\ResidentEvolutionPeriod;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class ResidentEvolutionReportService
{
    public const CSV_COLUMNS = [
        'type', 'measured_at', 'resident_id', 'resident_name',
        'systolic', 'diastolic', 'heart_rate', 'temperature', 'oxygen_saturation', 'respiratory_rate', 'blood_glucose',
        'weight_kg', 'height_cm', 'bmi', 'is_estimated', 'recorded_by', 'recorded_by_name',
    ];

    public function rowsForCsv(int $facilityId, int $residentId, ResidentEvolutionPeriod $period): iterable
    {
        $resident = Resident::query()->where('facility_id', $facilityId)->findOrFail($residentId, ['id', 'name']);

        $vitals = $resident->vitalSigns()
            ->where('measured_at', '>=', $period->startUtc)
            ->where('measured_at', '<', $period->endUtc)
            ->toBase()
            ->selectRaw(<<<'SQL'
                'vital_signs' as type, id, measured_at, recorded_by,
                systolic_pressure as systolic, diastolic_pressure as diastolic, heart_rate,
                temperature, oxygen_saturation, respiratory_rate, blood_glucose,
                NULL as weight_kg, NULL as height_cm, NULL as bmi, NULL as is_estimated
                SQL);

        $weights = $resident->anthropometricMeasurements()
            ->where('status', AnthropometricStatus::Valid->value)
            ->where('measured_at', '>=', $period->startUtc)
            ->where('measured_at', '<', $period->endUtc)
            ->toBase()
            ->selectRaw(<<<'SQL'
                'weight' as type, id, measured_at, recorded_by,
                NULL, NULL, NULL, NULL, NULL, NULL, NULL,
                weight_kg, height_cm, bmi, is_estimated
                SQL);

        // The author name makes the file readable outside the system, as in
        // the nursing evolutions CSV (author_id + author_name). The join
        // ignores soft deletes, so a removed user still names their records.
        return DB::query()->fromSub($vitals->unionAll($weights), 'measurements')
            ->leftJoin('users', 'users.id', '=', 'measurements.recorded_by')
            ->select('measurements.*', 'users.name as recorded_by_name')
            ->orderBy('measurements.measured_at')->orderBy('measurements.type')->orderBy('measurements.id')
            ->cursor()
            ->map(fn ($row) => [
                $row->type,
                CarbonImmutable::parse($row->measured_at, 'UTC')->setTimezone($period->timezone),
                $resident->id, $resident->name,
                $row->systolic, $row->diastolic, $row->heart_rate, $row->temperature,
                $row->oxygen_saturation, $row->respiratory_rate, $row->blood_glucose,
                $row->weight_kg, $row->height_cm, $row->bmi,
                $row->is_estimated === null ? null : (bool) $row->is_estimated,
                $row->recorded_by,
                $row->recorded_by_name,
            ]);
    }

    public function overview(int $facilityId, int $residentId, ResidentEvolutionPeriod $period): array
    {
        $resident = Resident::query()->where('facility_id', $facilityId)->with([
            'wing:id,name',
            'healthRecords' => fn ($query) => $query
                ->where('category', HealthRecordCategory::Diagnosis->value)
                ->whereIn('status', [HealthRecordStatus::Active->value, HealthRecordStatus::InMonitoring->value])
                ->orderBy('id')
                ->select('id', 'resident_id', 'condition', 'status'),
            'allergies' => fn ($query) => $query->orderBy('allergies.id')->select('allergies.id', 'allergies.name'),
        ])->findOrFail($residentId);

        $total = NursingNote::query()
            ->forReportPeriod($facilityId, $period->startUtc, $period->endUtc)
            ->where('resident_id', $resident->id)->count();

        return [
            'resident' => $resident,
            'period' => $period,
            'summary' => [
                'notes' => ['total' => $total, 'per_day' => round($total / $period->days, 1)],
                ...$this->vitalSigns($resident, $period),
                'weight' => $this->weight($resident, $period),
            ],
        ];
    }

    public function charts(int $facilityId, int $residentId, ResidentEvolutionPeriod $period): array
    {
        $resident = Resident::query()->where('facility_id', $facilityId)->findOrFail($residentId);

        return [
            'period' => $period,
            'vital_signs' => $this->vitalSignSeries($resident, $period),
            'weight' => $this->weightSeries($resident, $period),
            'hydration' => $this->hydrationSeries($facilityId, $resident, $period),
            'meals' => $this->mealSeries($resident, $period),
        ];
    }

    public function medication(int $facilityId, int $residentId, ResidentEvolutionPeriod $period): array
    {
        Resident::query()->where('facility_id', $facilityId)->findOrFail($residentId);

        // Deleting a prescription keeps its past doses: they happened, so the
        // frequency type is read from soft-deleted prescriptions too.
        $fixed = MedicationSchedule::query()
            ->where('resident_id', $residentId)
            ->where('scheduled_at', '>=', $period->startUtc)
            ->where('scheduled_at', '<', $period->endUtc)
            ->whereHas('prescription', fn ($query) => $query->withTrashed()->where('frequency_type', PrescriptionFrequencyType::Fixed->value));

        $now = CarbonImmutable::now();
        $administered = (clone $fixed)->where('status', MedicationScheduleStatus::Administered->value)->count();
        $cancelled = (clone $fixed)->where('status', MedicationScheduleStatus::Cancelled->value)->count();
        $notAdministered = (clone $fixed)
            ->whereIn('status', [MedicationScheduleStatus::Pending->value, MedicationScheduleStatus::Late->value])
            ->where('scheduled_at', '<', $now)
            ->count();

        $cancellations = (clone $fixed)
            ->where('status', MedicationScheduleStatus::Cancelled->value)
            ->with(['medication' => fn ($query) => $query->withTrashed()])
            ->orderByDesc('scheduled_at')
            ->orderByDesc('id')
            ->limit(20)
            ->get(['id', 'medication_id', 'scheduled_at', 'notes'])
            ->map(fn (MedicationSchedule $schedule) => [
                'scheduled_at' => $schedule->scheduled_at,
                'medication' => $this->medicationLabel($schedule->medication?->name, $schedule->medication?->dosage),
                'reason' => $schedule->notes,
            ])->all();

        $asNeeded = MedicationSchedule::query()
            ->where('resident_id', $residentId)
            ->where('status', MedicationScheduleStatus::Administered->value)
            ->where('administered_at', '>=', $period->startUtc)
            ->where('administered_at', '<', $period->endUtc)
            ->whereHas('prescription', fn ($query) => $query->withTrashed()->where('frequency_type', PrescriptionFrequencyType::Sos->value))
            ->with(['medication' => fn ($query) => $query->withTrashed()])
            ->get(['id', 'medication_id'])
            ->groupBy('medication_id')
            ->map(fn ($schedules) => [
                'medication' => $this->medicationLabel($schedules->first()->medication?->name, $schedules->first()->medication?->dosage),
                'times' => $schedules->count(),
            ])
            ->sortBy([['times', 'desc'], ['medication', 'asc']])
            ->values()
            ->all();

        return [
            'period' => $period,
            'scheduled' => [
                'administered' => $administered,
                'cancelled' => $cancelled,
                'not_administered' => $notAdministered,
                'cancellations' => $cancellations,
            ],
            'as_needed' => $asNeeded,
        ];
    }

    public function audit(User $user, int $residentId, string $action): void
    {
        RecordAccessed::dispatch('report.resident-evolution', null, (string) $residentId, (string) $user->id, $action);
    }

    private function vitalSigns(Resident $resident, ResidentEvolutionPeriod $period): array
    {
        $query = $resident->vitalSigns()
            ->where('measured_at', '>=', $period->startUtc)
            ->where('measured_at', '<', $period->endUtc);
        $stats = (clone $query)->toBase()->selectRaw(<<<'SQL'
            AVG(systolic_pressure) as avg_systolic,
            AVG(diastolic_pressure) as avg_diastolic,
            AVG(blood_glucose) as avg_glucose,
            MIN(blood_glucose) as min_glucose,
            MAX(blood_glucose) as max_glucose,
            AVG(oxygen_saturation) as avg_oxygen,
            MIN(oxygen_saturation) as min_oxygen
            SQL)->first();

        $peak = $stats->avg_systolic === null ? null : $query->whereNotNull('systolic_pressure')
            ->orderByDesc('systolic_pressure')
            ->orderByDesc('diastolic_pressure')
            ->orderByDesc('measured_at')
            ->orderByDesc('id')
            ->first(['systolic_pressure', 'diastolic_pressure', 'measured_at']);

        return [
            'blood_pressure' => $stats->avg_systolic === null && $stats->avg_diastolic === null ? null : [
                'avg_systolic' => $stats->avg_systolic === null ? null : (int) round($stats->avg_systolic),
                'avg_diastolic' => $stats->avg_diastolic === null ? null : (int) round($stats->avg_diastolic),
                'peak' => $peak,
            ],
            'blood_glucose' => $stats->avg_glucose === null ? null : [
                'avg' => (int) round($stats->avg_glucose),
                'min' => (int) $stats->min_glucose,
                'max' => (int) $stats->max_glucose,
            ],
            'oxygen_saturation' => $stats->avg_oxygen === null ? null : [
                'avg' => (int) round($stats->avg_oxygen),
                'min' => (int) $stats->min_oxygen,
            ],
        ];
    }

    private function weight(Resident $resident, ResidentEvolutionPeriod $period): array
    {
        $valid = $resident->anthropometricMeasurements()
            ->where('status', AnthropometricStatus::Valid->value)
            ->where('measured_at', '<', $period->endUtc);
        $current = (clone $valid)->orderByDesc('measured_at')->orderByDesc('id')->first();
        if ($current === null || $current->measured_at->lt($period->startUtc)) {
            return ['current' => $current, 'change' => null];
        }

        $baseline = (clone $valid)->where('measured_at', '>=', $period->startUtc)
            ->orderBy('measured_at')->orderBy('id')->first();

        if ($current->is($baseline)) {
            $baseline = $valid->where('measured_at', '<', $period->startUtc)
                ->orderByDesc('measured_at')->orderByDesc('id')->first();
        }

        if ($baseline === null) {
            return ['current' => $current, 'change' => null];
        }

        $difference = round($current->weight_kg - $baseline->weight_kg, 1);
        $baselineDate = $baseline->measured_at->copy()->setTimezone($period->timezone)->toDateString();
        $currentDate = $current->measured_at->copy()->setTimezone($period->timezone)->toDateString();

        return [
            'current' => $current,
            'change' => [
                'weight_kg' => $difference,
                'percent' => round($difference / $baseline->weight_kg * 100, 1),
                'days' => (int) CarbonImmutable::parse($baselineDate, 'UTC')->diffInDays(CarbonImmutable::parse($currentDate, 'UTC')),
            ],
        ];
    }

    private function vitalSignSeries(Resident $resident, ResidentEvolutionPeriod $period): array
    {
        return $resident->vitalSigns()
            ->where('measured_at', '>=', $period->startUtc)
            ->where('measured_at', '<', $period->endUtc)
            ->where(fn ($query) => $query->whereNotNull('systolic_pressure')->orWhereNotNull('diastolic_pressure')->orWhereNotNull('heart_rate'))
            ->orderBy('measured_at')
            ->orderBy('id')
            ->get(['measured_at', 'systolic_pressure', 'diastolic_pressure', 'heart_rate'])
            ->map(fn ($vitalSign) => [
                'measured_at' => $vitalSign->measured_at,
                'systolic' => $vitalSign->systolic_pressure === null ? null : (int) $vitalSign->systolic_pressure,
                'diastolic' => $vitalSign->diastolic_pressure === null ? null : (int) $vitalSign->diastolic_pressure,
                'heart_rate' => $vitalSign->heart_rate === null ? null : (int) $vitalSign->heart_rate,
            ])->all();
    }

    private function weightSeries(Resident $resident, ResidentEvolutionPeriod $period): array
    {
        return $resident->anthropometricMeasurements()
            ->where('status', AnthropometricStatus::Valid->value)
            ->where('measured_at', '>=', $period->startUtc)
            ->where('measured_at', '<', $period->endUtc)
            ->orderBy('measured_at')
            ->orderBy('id')
            ->get(['measured_at', 'weight_kg', 'is_estimated'])
            ->map(fn ($measurement) => [
                'measured_at' => $measurement->measured_at,
                'weight_kg' => (float) $measurement->weight_kg,
                'is_estimated' => $measurement->is_estimated,
            ])->all();
    }

    private function hydrationSeries(int $facilityId, Resident $resident, ResidentEvolutionPeriod $period): array
    {
        $days = array_fill_keys($this->periodDays($period), ['total_ml' => 0, 'logs' => 0]);

        HydrationLog::query()
            ->where('facility_id', $facilityId)
            ->where('resident_id', $resident->id)
            ->where('recorded_at', '>=', $period->startUtc)
            ->where('recorded_at', '<', $period->endUtc)
            ->get(['recorded_at', 'amount_ml'])
            ->each(function (HydrationLog $log) use (&$days, $period): void {
                $date = $log->recorded_at->copy()->setTimezone($period->timezone)->toDateString();
                if (! array_key_exists($date, $days)) {
                    return;
                }
                $days[$date]['total_ml'] += (int) $log->amount_ml;
                $days[$date]['logs']++;
            });

        $to = Carbon::createFromFormat('Y-m-d', $period->to, $period->timezone)->endOfDay();
        $target = app(NutritionReportService::class)
            ->hydrationTargets($facilityId, $to, [$resident->id])[$resident->id] ?? null;
        $target = $target !== null && $target > 0 ? $target : null;
        $daysMet = $target === null ? null : 0;
        $series = [];

        foreach ($days as $date => $totals) {
            $logged = $totals['logs'] > 0;
            $totalMl = $logged ? $totals['total_ml'] : null;
            if ($target !== null && $logged && $totalMl >= $target) {
                $daysMet++;
            }
            $series[] = ['date' => $date, 'total_ml' => $totalMl, 'logs' => $totals['logs']];
        }

        return ['target_ml' => $target, 'days_met' => $daysMet, 'days' => $series];
    }

    private function mealSeries(Resident $resident, ResidentEvolutionPeriod $period): array
    {
        $days = array_fill_keys($this->periodDays($period), ['weighted_sum' => 0, 'logs' => 0, 'refusals' => 0]);
        $refusalMealTypes = [];

        MealIngestionLog::query()
            ->where('facility_id', $resident->facility_id)
            ->where('resident_id', $resident->id)
            ->where('recorded_at', '>=', $period->startUtc)
            ->where('recorded_at', '<', $period->endUtc)
            ->with('prescribedMeal:id,meal_type')
            ->get(['id', 'ingestion_status', 'prescribed_meal_id', 'recorded_at'])
            ->each(function (MealIngestionLog $log) use (&$days, &$refusalMealTypes, $period): void {
                $date = $log->recorded_at->copy()->setTimezone($period->timezone)->toDateString();
                if (! array_key_exists($date, $days)) {
                    return;
                }
                $days[$date]['weighted_sum'] += IngestionAcceptance::weight($log->ingestion_status->value);
                $days[$date]['logs']++;
                if ($log->ingestion_status === IngestionStatus::REFUSED) {
                    $days[$date]['refusals']++;
                    $mealType = $log->prescribedMeal?->meal_type?->value;
                    if ($mealType !== null) {
                        $refusalMealTypes[$mealType] = true;
                    }
                }
            });

        $series = [];
        $totalRefusals = 0;
        foreach ($days as $date => $totals) {
            $totalRefusals += $totals['refusals'];
            $series[] = [
                'date' => $date,
                'acceptance_percent' => $totals['logs'] > 0 ? round($totals['weighted_sum'] / $totals['logs'], 2) : null,
                'logs' => $totals['logs'],
                'refusals' => $totals['refusals'],
            ];
        }

        $orderedMealTypes = array_values(array_filter(
            MealType::values(),
            fn (string $mealType) => isset($refusalMealTypes[$mealType]),
        ));

        return [
            'refusals' => $totalRefusals,
            'refusal_meal_types' => $orderedMealTypes,
            'days' => $series,
        ];
    }

    /** @return array<int, string> */
    private function periodDays(ResidentEvolutionPeriod $period): array
    {
        $days = [];
        $day = CarbonImmutable::createFromFormat('!Y-m-d', $period->from, $period->timezone);
        $end = CarbonImmutable::createFromFormat('!Y-m-d', $period->to, $period->timezone);

        while ($day->lte($end)) {
            $days[] = $day->toDateString();
            $day = $day->addDay();
        }

        return $days;
    }

    private function medicationLabel(?string $name, ?string $dosage): string
    {
        return trim(($name ?? '').' '.($dosage ?? ''));
    }
}
