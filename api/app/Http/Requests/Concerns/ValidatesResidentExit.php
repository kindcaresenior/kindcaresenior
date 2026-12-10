<?php

namespace App\Http\Requests\Concerns;

use App\Enums\ResidentStatus;
use App\Models\Resident;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Validation\Rule;
use Throwable;

/**
 * The exit moment (TASK-770). The client sends `discharged_at`; a value
 * without an offset is wall-clock time in the system time zone. It is
 * required when the resident moves to an exit status, refused for any other
 * status, and never in the future. `discharge_date` is derived from it, so
 * the client no longer sends it.
 */
trait ValidatesResidentExit
{
    protected function normalizeDischargedAt(): void
    {
        $value = $this->input('discharged_at');
        if (! is_string($value) || $value === '') {
            return;
        }

        try {
            $zone = app(SystemSettingsService::class)->timezone();
            $this->merge(['discharged_at' => Carbon::parse($value, $zone)->utc()->toIso8601String()]);
        } catch (Throwable) {
            // Left as sent: the date rule reports it.
        }
    }

    /** @return array<string, array<int, mixed>> */
    protected function exitRules(?Resident $resident): array
    {
        $status = $this->input('status', $resident?->status?->value ?? ResidentStatus::Active->value);
        $leaving = in_array($status, ResidentStatus::exits(), true);
        $wasOut = $resident?->status?->isExit() ?? false;

        return [
            'discharge_date' => ['prohibited'],
            'discharged_at' => [
                Rule::requiredIf($leaving && ! $wasOut),
                Rule::prohibitedIf(! $leaving),
                'date',
                'before_or_equal:now',
            ],
        ];
    }
}
