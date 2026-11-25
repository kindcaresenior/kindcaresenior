<?php

namespace App\Http\Requests;

use App\Models\Resident;
use App\Policies\AnthropometricMeasurementPolicy;
use App\Services\SystemSettingsService;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

abstract class AnthropometricMeasurementRequest extends FormRequest
{
    private ?string $systemTimezone = null;

    protected function authorizeForResident(string $ability): bool
    {
        $user = $this->user();
        $resident = $this->route('resident');

        if ($user?->facility_id === null) {
            return false;
        }

        // Check the facility independently of the authorization policy.
        abort_unless($resident instanceof Resident && $resident->facility_id === $user->facility_id, 404);

        return app(AnthropometricMeasurementPolicy::class)->{$ability}($user, $resident);
    }

    public function timezone(): string
    {
        return $this->systemTimezone ??= app(SystemSettingsService::class)->timezone();
    }

    protected function measurementRules(): array
    {
        return [
            'measured_at' => ['bail', 'required', 'string', 'date', function (string $attribute, string $value, Closure $fail): void {
                if ($this->parseMeasuredAt($value)->gt(CarbonImmutable::now('UTC')->addMinutes(5))) {
                    $fail('The measurement time cannot be more than five minutes in the future.');
                }
            }],
            'weight_kg' => ['required', 'numeric', 'between:20,250', 'decimal:0,1'],
            'height_cm' => ['required', 'numeric', 'between:100,220', 'decimal:0,1'],
            'is_estimated' => ['sometimes', 'required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    protected function parseMeasuredAt(string $value): CarbonImmutable
    {
        return CarbonImmutable::parse($value, $this->timezone())->utc();
    }
}
