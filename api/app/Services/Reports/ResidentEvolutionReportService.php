<?php

namespace App\Services\Reports;

use App\Enums\AnthropometricStatus;
use App\Enums\HealthRecordCategory;
use App\Enums\HealthRecordStatus;
use App\Events\RecordAccessed;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Support\ResidentEvolutionPeriod;
use Carbon\CarbonImmutable;

class ResidentEvolutionReportService
{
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
}
