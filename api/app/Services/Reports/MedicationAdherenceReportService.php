<?php

namespace App\Services\Reports;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Medication adherence report (TASK-312).
 *
 * `medication_schedules` has no facility_id, so the scope always goes through
 * `resident.facility_id`. Soft-deleted residents are excluded explicitly because
 * the join bypasses the model's global scope.
 *
 * adherence_rate = administered / (scheduled - cancelled) * 100. Cancelled doses
 * are not a missed dose, so they leave the denominator; the rate is null when
 * the denominator is zero. When a `status[]` filter is applied the whole
 * aggregation (numerator included) runs over the filtered set.
 */
class MedicationAdherenceReportService
{
    public function build(int $facilityId, Carbon $from, Carbon $to, ?int $residentId = null, array $statuses = []): array
    {
        $base = $this->baseQuery($facilityId, $from, $to, $residentId, $statuses);

        $counts = $this->statusCounts($base);

        return [
            'period' => [
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'filters' => [
                'resident_id' => $residentId,
                'status' => array_values($statuses),
            ],
            'summary' => [
                'scheduled' => $counts['scheduled'],
                'administered' => $counts['administered'],
                'late' => $counts['late'],
                'pending' => $counts['pending'],
                'cancelled' => $counts['cancelled'],
                'adherence_rate' => $this->rate(
                    $counts['administered'],
                    $counts['scheduled'] - $counts['cancelled'],
                ),
            ],
            'by_resident' => $this->byResident($facilityId, $from, $to, $residentId, $statuses),
            'by_caregiver' => $this->byCaregiver($facilityId, $from, $to, $residentId, $statuses),
        ];
    }

    /** CSV rows mirror `by_resident` (bounded by the resident count). */
    public function csvRows(int $facilityId, Carbon $from, Carbon $to, ?int $residentId = null, array $statuses = []): array
    {
        return array_map(
            fn (array $row) => [
                $row['resident_id'],
                $row['name'],
                $row['room'],
                $row['scheduled'],
                $row['administered'],
                $row['late'],
                $row['pending'],
                $row['cancelled'],
                $row['adherence_rate'],
            ],
            $this->byResident($facilityId, $from, $to, $residentId, $statuses),
        );
    }

    private function baseQuery(int $facilityId, Carbon $from, Carbon $to, ?int $residentId, array $statuses)
    {
        return DB::table('medication_schedules')
            ->join('residents', 'residents.id', '=', 'medication_schedules.resident_id')
            ->where('residents.facility_id', $facilityId)
            ->whereNull('residents.deleted_at')
            ->where('medication_schedules.scheduled_at', '>=', $from)
            ->where('medication_schedules.scheduled_at', '<=', $to)
            ->when($residentId !== null, fn ($query) => $query->where('medication_schedules.resident_id', $residentId))
            ->when(
                $statuses !== [],
                fn ($query) => $query->whereIn('medication_schedules.status', $statuses),
            );
    }

    /** @return array{scheduled: int, administered: int, late: int, pending: int, cancelled: int} */
    private function statusCounts($query): array
    {
        $tally = $query
            ->clone()
            ->selectRaw('medication_schedules.status as status, COUNT(*) as total')
            ->groupBy('medication_schedules.status')
            ->pluck('total', 'status');

        $counts = ['scheduled' => 0, 'administered' => 0, 'late' => 0, 'pending' => 0, 'cancelled' => 0];

        foreach ($tally as $status => $total) {
            $counts['scheduled'] += (int) $total;

            if (in_array($status, ['administered', 'late', 'pending', 'cancelled'], true)) {
                $counts[$status] = (int) $total;
            }
        }

        return $counts;
    }

    private function byResident(int $facilityId, Carbon $from, Carbon $to, ?int $residentId, array $statuses): array
    {
        return $this->baseQuery($facilityId, $from, $to, $residentId, $statuses)
            ->selectRaw(
                'medication_schedules.resident_id as resident_id,'
                .'residents.name as name, residents.room as room,'
                .'COUNT(*) as scheduled,'
                .$this->statusSum('administered').' as administered,'
                .$this->statusSum('late').' as late,'
                .$this->statusSum('pending').' as pending,'
                .$this->statusSum('cancelled').' as cancelled',
            )
            ->groupBy('medication_schedules.resident_id', 'residents.name', 'residents.room')
            ->orderBy('residents.name')
            ->get()
            ->map(function ($row) {
                $scheduled = (int) $row->scheduled;
                $administered = (int) $row->administered;
                $cancelled = (int) $row->cancelled;

                return [
                    'resident_id' => (int) $row->resident_id,
                    'name' => $row->name,
                    'room' => $row->room,
                    'scheduled' => $scheduled,
                    'administered' => $administered,
                    'late' => (int) $row->late,
                    'pending' => (int) $row->pending,
                    'cancelled' => $cancelled,
                    'adherence_rate' => $this->rate($administered, $scheduled - $cancelled),
                ];
            })
            ->all();
    }

    private function byCaregiver(int $facilityId, Carbon $from, Carbon $to, ?int $residentId, array $statuses): array
    {
        return $this->baseQuery($facilityId, $from, $to, $residentId, $statuses)
            ->join('users', 'users.id', '=', 'medication_schedules.administered_by')
            ->whereNotNull('medication_schedules.administered_by')
            ->selectRaw(
                'medication_schedules.administered_by as user_id, users.name as name,'
                .'COUNT(*) as total,'
                .$this->statusSum('administered').' as administered,'
                .$this->statusSum('late').' as late',
            )
            ->groupBy('medication_schedules.administered_by', 'users.name')
            ->orderByDesc('total')
            ->orderBy('users.name')
            ->get()
            ->map(fn ($row) => [
                'user_id' => (int) $row->user_id,
                'name' => $row->name,
                'administered' => (int) $row->administered,
                'late' => (int) $row->late,
            ])
            ->all();
    }

    private function statusSum(string $status): string
    {
        return "SUM(CASE WHEN medication_schedules.status = '"
            .$status
            ."' THEN 1 ELSE 0 END)";
    }

    private function rate(int $administered, int $denominator): ?float
    {
        if ($denominator <= 0) {
            return null;
        }

        return round($administered / $denominator * 100, 2);
    }
}
