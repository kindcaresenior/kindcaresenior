<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use Carbon\Carbon;

class MedicationScheduleGenerator
{
    public function generateForDate(Carbon $date): int
    {
        $this->closeExpired($date);

        $dateString = $date->toDateString();

        $prescriptions = Prescription::where('status', 'active')
            ->whereDate('start_date', '<=', $dateString)
            ->where(function ($query) use ($dateString) {
                $query->whereNull('end_date')
                    ->orWhereDate('end_date', '>=', $dateString);
            })
            ->get();

        $created = 0;

        foreach ($prescriptions as $prescription) {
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

    public function closeExpired(Carbon $date): int
    {
        $dateString = $date->toDateString();

        $closed = Prescription::where('status', 'active')
            ->whereNotNull('end_date')
            ->whereDate('end_date', '<', $dateString)
            ->update(['status' => 'closed']);

        return (int) $closed;
    }
}
