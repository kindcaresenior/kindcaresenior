<?php

namespace App\Services;

use Carbon\Carbon;

class PrescriptionFrequencyCalculator
{
    /**
     * Generate the times of day for a fixed-schedule prescription.
     *
     * Starting from $firstDoseTime, builds times repeating every
     * $intervalHours until the starting minute-of-day is reached again
     * (an exact multiple of 24h). Wraps past midnight, so e.g. interval
     * 8h from "08:00" produces ["08:00", "16:00", "00:00"].
     *
     * $intervalHours must divide 24 evenly (4, 6, 8, 12 or 24) or be a full
     * multiple of 24 (48), which yields a single daily anchor time
     * (e.g. interval 48h from "08:00" produces ["08:00"]); the schedule
     * generator is responsible for skipping the off days in that case.
     *
     * @param  string  $firstDoseTime  "HH:MM", or "HH:MM:SS" as MariaDB and MySQL return TIME columns
     * @return array<int, string> List of "HH:MM" times.
     */
    public function calculate(int $intervalHours, string $firstDoseTime): array
    {
        $start = Carbon::createFromTimeString($firstDoseTime);
        $startMinutes = $start->hour * 60 + $start->minute;

        $minutesPerDay = 24 * 60;
        $step = $intervalHours * 60;

        $times = [];
        $minutes = $startMinutes;

        do {
            $times[] = sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
            $minutes = ($minutes + $step) % $minutesPerDay;
        } while ($minutes !== $startMinutes);

        return $times;
    }
}
