<?php

namespace App\Support;

use Carbon\CarbonImmutable;

final readonly class ResidentEvolutionPeriod
{
    public CarbonImmutable $startUtc;

    public CarbonImmutable $endUtc;

    public int $days;

    public function __construct(public string $from, public string $to, public string $timezone)
    {
        $firstDay = CarbonImmutable::createFromFormat('!Y-m-d', $from, 'UTC');
        $lastDay = CarbonImmutable::createFromFormat('!Y-m-d', $to, 'UTC');
        $this->days = (int) $firstDay->diffInDays($lastDay) + 1;
        $this->startUtc = $firstDay->shiftTimezone($timezone)->utc();
        $this->endUtc = $lastDay->addDay()->shiftTimezone($timezone)->utc();
    }

    public function toArray(): array
    {
        return ['from' => $this->from, 'to' => $this->to, 'timezone' => $this->timezone, 'days' => $this->days];
    }
}
