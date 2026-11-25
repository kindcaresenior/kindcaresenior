<?php

namespace App\Http\Requests;

use App\Models\Resident;
use App\Policies\AnthropometricMeasurementPolicy;
use App\Services\SystemSettingsService;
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
}
