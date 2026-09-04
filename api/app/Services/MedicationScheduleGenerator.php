<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use Carbon\Carbon;

class MedicationScheduleGenerator
{
    private const ALTERNATE_DAY_INTERVAL_HOURS = 48;

    public function generateForDate(Carbon $date): int
    {
        $dateString = $date->toDateString();

        $prescriptions = Prescription::where('status', PrescriptionStatus::Active->value)
            ->where('frequency_type', '!=', PrescriptionFrequencyType::Sos->value)
            ->whereDate('start_date', '<=', $dateString)
            ->where(function ($query) use ($dateString) {
                $query->whereNull('end_date')
                    ->orWhereDate('end_date', '>=', $dateString);
            })
            ->get();

        $created = 0;

        foreach ($prescriptions as $prescription) {
            if ($prescription->interval_hours === self::ALTERNATE_DAY_INTERVAL_HOURS
                && ! $this->isAlternateDay($prescription->start_date, $date)) {
                continue;
            }

            $times = $prescription->frequency_times;

            if (! is_array($times) || empty($times)) {
                continue;
            }

            foreach ($times as $time) {
                // $time expected format HH:MM
                $scheduledAt = Carbon::parse($dateString.' '.$time);

                $exists = MedicationSchedule::where('prescription_id', $prescription->id)
                    ->where('scheduled_at', $scheduledAt)
                    ->exists();

                if ($exists) {
                    continue;
                }

                MedicationSchedule::create([
                    'prescription_id' => $prescription->id,
                    'resident_id' => $prescription->resident_id,
                    'medication_id' => $prescription->medication_id,
                    'scheduled_at' => $scheduledAt,
                    'status' => MedicationScheduleStatus::Pending,
                ]);

                $created++;
            }
        }

        return $created;
    }

    /**
     * Alternate-day prescriptions (interval_hours = 48) are dosed on the
     * start date and then every two days, so only even parity days.
     */
    private function isAlternateDay(Carbon $startDate, Carbon $date): bool
    {
        $daysSinceStart = $startDate->copy()->startOfDay()->diffInDays($date->copy()->startOfDay());

        return $daysSinceStart % 2 === 0;
    }
}
