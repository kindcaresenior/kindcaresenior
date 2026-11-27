<?php

namespace App\Support;

use App\Services\SystemSettingsService;
use Carbon\CarbonImmutable;

/**
 * A report period made of civil dates in one time zone (TASK-728d).
 *
 * `from` and `to` stay calendar dates; the query uses the UTC instants of the
 * local midnight that starts `from` and of the local midnight after `to`
 * (exclusive end), following the same day rule as SystemSettingsService.
 */
final readonly class LocalDateRange
{
    public CarbonImmutable $startUtc;

    public CarbonImmutable $endUtc;

    /** Local midnight that starts the last day (`to`), in UTC. */
    public CarbonImmutable $lastDayStartUtc;

    public function __construct(public string $from, public string $to, public string $timezone)
    {
        $this->startUtc = SystemSettingsService::dayBounds($from, $timezone)['start'];
        ['start' => $this->lastDayStartUtc, 'end' => $this->endUtc] = SystemSettingsService::dayBounds($to, $timezone);
    }

    /** Local calendar date (Y-m-d) of a stored instant. */
    public function localDate(\DateTimeInterface $instant): string
    {
        return CarbonImmutable::instance($instant)->setTimezone($this->timezone)->toDateString();
    }
}
