<?php

namespace App\Console\Commands;

use App\Services\MedicationScheduleGenerator;
use Carbon\Carbon;
use Illuminate\Console\Command;

class GenerateMedicationSchedule extends Command
{
    protected $signature = 'medications:generate-schedule {--date= : Date in Y-m-d format, defaults to today}
        {--upcoming-only : Skip slots that already passed (used on a mid-day restart)}';

    protected $description = 'Generate medication schedules for a given date based on active prescriptions';

    public function handle(MedicationScheduleGenerator $generator): int
    {
        $dateOption = $this->option('date');

        if ($dateOption) {
            try {
                $date = Carbon::parse($dateOption);
            } catch (\Exception $e) {
                $this->error("Invalid date format: {$dateOption}. Expected Y-m-d.");

                return self::FAILURE;
            }
        } else {
            // "Today" is the calendar day in the system time zone, not in UTC.
            $date = $generator->dayOf(now());
        }

        $count = $generator->generateForDate($date, $this->option('upcoming-only') ? now() : null);

        $this->info("Generated {$count} medication schedule(s) for {$date->toDateString()}.");

        return self::SUCCESS;
    }
}
