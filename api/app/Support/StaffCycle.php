<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Week arithmetic for repeating staff schedules.
 *
 * Weeks start on Sunday (matching `day_of_week`: 0 = Sunday). An employee's
 * cycle repeats every `cycle_weeks` weeks, counted from the week that contains
 * the anchor date: that week is cycle week 0, the next one is 1, and so on.
 * A 12x36 shift (works every other day) needs a 2-week cycle, because the
 * pattern only repeats after 14 days.
 */
final class StaffCycle
{
    /** Longest supported cycle, in weeks. */
    public const MAX_WEEKS = 2;

    /** Sunday 00:00 of the week containing `$date`. */
    public static function weekStart(CarbonInterface $date): CarbonImmutable
    {
        return CarbonImmutable::create($date->year, $date->month, $date->day, 0, 0, 0)
            ->subDays($date->dayOfWeek);
    }

    /**
     * Cycle week (0-based) that `$date` falls in.
     *
     * Always 0 for 1-week cycles or when there is no anchor. Dates before the
     * anchor are handled too (the cycle extends backwards).
     */
    public static function weekIndex(int $cycleWeeks, ?CarbonInterface $anchor, CarbonInterface $date): int
    {
        if ($cycleWeeks <= 1 || $anchor === null) {
            return 0;
        }

        $weeks = intdiv(self::dayNumber(self::weekStart($date)) - self::dayNumber(self::weekStart($anchor)), 7);

        return (($weeks % $cycleWeeks) + $cycleWeeks) % $cycleWeeks;
    }

    /** Days since the epoch, immune to timezone/DST offsets. */
    private static function dayNumber(CarbonInterface $date): int
    {
        return intdiv(gmmktime(0, 0, 0, $date->month, $date->day, $date->year), 86400);
    }
}
