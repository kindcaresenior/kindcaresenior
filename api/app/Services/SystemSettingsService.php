<?php

namespace App\Services;

use App\Events\RecordModified;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class SystemSettingsService
{
    public function all(): array
    {
        return array_replace([
            'medication_early_minutes' => config('medications.early_tolerance_minutes'),
            'medication_late_minutes' => config('medications.late_tolerance_minutes'),
            'default_timezone' => config('app.on_call_timezone'),
        ], SystemSetting::query()->pluck('value', 'key')->all());
    }

    /**
     * The system-wide IANA time zone in which wall-clock times (such as a
     * prescription's dose times) are interpreted. Falls back to UTC if the
     * stored value is not a valid zone.
     */
    public function timezone(): string
    {
        $zone = $this->all()['default_timezone'] ?? null;

        return is_string($zone) && in_array($zone, \DateTimeZone::listIdentifiers(), true) ? $zone : 'UTC';
    }

    /**
     * The current calendar day (Y-m-d) in the system time zone.
     */
    public function today(): string
    {
        return $this->localNow()->toDateString();
    }

    /** @return array{now: CarbonImmutable, date: string, start: CarbonImmutable, end: CarbonImmutable} */
    public function localDay(?string $date = null): array
    {
        $now = $this->localNow();
        $date ??= $now->toDateString();

        return ['now' => $now, 'date' => $date, ...self::dayBounds($date, $now->getTimezone())];
    }

    /**
     * UTC instants of the local midnight that starts `$date` and of the next
     * local midnight (exclusive end), so a day may last 23 or 25 hours.
     *
     * @return array{start: CarbonImmutable, end: CarbonImmutable}
     */
    public static function dayBounds(string $date, \DateTimeZone|string $timezone): array
    {
        // Compute the next calendar date before interpreting either midnight in the system time zone.
        $nextDate = CarbonImmutable::parse($date, 'UTC')->addDay()->toDateString();

        return [
            'start' => CarbonImmutable::parse($date, $timezone)->utc(),
            'end' => CarbonImmutable::parse($nextDate, $timezone)->utc(),
        ];
    }

    private function localNow(): CarbonImmutable
    {
        return CarbonImmutable::now($this->timezone());
    }

    /**
     * Saves only the settings whose value actually changed, and audits just
     * those rows (saved row id, never the key name).
     */
    public function update(array $values, User $user): array
    {
        $current = $this->all();

        DB::transaction(function () use ($values, $user, $current) {
            foreach ($values as $key => $value) {
                if (str_ends_with($key, '_minutes')) {
                    $value = (int) $value;
                }

                if (($current[$key] ?? null) === $value) {
                    continue;
                }

                $setting = SystemSetting::query()->updateOrCreate(['key' => $key], ['value' => $value, 'updated_by' => $user->id]);
                DB::afterCommit(fn () => RecordModified::dispatch(SystemSetting::class, $setting->id, null, $user->id, 'update'));
            }
        });

        return $this->all();
    }
}
