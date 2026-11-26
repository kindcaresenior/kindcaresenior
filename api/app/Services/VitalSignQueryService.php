<?php

namespace App\Services;

use App\Models\Resident;
use App\Models\VitalSign;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class VitalSignQueryService
{
    public function __construct(private readonly SystemSettingsService $settings) {}

    /**
     * Measurements newest first. `from` and `to` are calendar days in the
     * system time zone (`to` inclusive), converted to a [start, end) range in UTC.
     */
    public function paginate(Resident $resident, ?string $from, ?string $to): LengthAwarePaginator
    {
        $query = $resident->vitalSigns()->with('recorder');

        if ($from !== null) {
            $query->where('measured_at', '>=', $this->startOfDay($from)->utc());
        }
        if ($to !== null) {
            $query->where('measured_at', '<', $this->startOfDay($to)->addDay()->utc());
        }

        return $query->orderByDesc('measured_at')->orderByDesc('id')->paginate(15);
    }

    public function latest(Resident $resident): ?VitalSign
    {
        return $resident->vitalSigns()->with('recorder')
            ->orderByDesc('measured_at')->orderByDesc('id')->first();
    }

    private function startOfDay(string $date): Carbon
    {
        return Carbon::createFromFormat('!Y-m-d', $date, $this->settings->timezone());
    }
}
