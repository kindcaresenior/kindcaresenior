<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\MedicationStatus;
use App\Enums\ResidentStatus;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Resident;
use App\Models\User;
use Carbon\Carbon;

/**
 * Counts for the dashboard cards, scoped to the user's facility. "Today" is the
 * calendar day in the system time zone (doses are stored in UTC).
 */
class DashboardSummaryService
{
    public function __construct(private readonly SystemSettingsService $settings) {}

    /**
     * @return array{date: string, pending_doses: int, late_doses: int, administered_doses: int, low_stock_medications: int, birthdays_today: int}
     */
    public function forUser(User $user): array
    {
        $zone = $this->settings->timezone();
        $today = Carbon::now($zone)->startOfDay();

        $doses = MedicationSchedule::query()
            ->whereHas('resident', fn ($q) => $q->where('facility_id', $user->facility_id))
            ->where('scheduled_at', '>=', $today->copy()->utc())
            ->where('scheduled_at', '<=', $today->copy()->endOfDay()->utc())
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return [
            'date' => $today->toDateString(),
            'pending_doses' => (int) ($doses[MedicationScheduleStatus::Pending->value] ?? 0),
            'late_doses' => (int) ($doses[MedicationScheduleStatus::Late->value] ?? 0),
            'administered_doses' => (int) ($doses[MedicationScheduleStatus::Administered->value] ?? 0),
            'low_stock_medications' => Medication::query()
                ->where('facility_id', $user->facility_id)
                ->where('status', MedicationStatus::Active->value)
                ->whereColumn('stock_quantity', '<=', 'minimum_stock_threshold')
                ->count(),
            'birthdays_today' => Resident::query()
                ->where('facility_id', $user->facility_id)
                ->where('status', ResidentStatus::Active->value)
                ->whereMonth('birth_date', $today->month)
                ->whereDay('birth_date', $today->day)
                ->count(),
        ];
    }
}
