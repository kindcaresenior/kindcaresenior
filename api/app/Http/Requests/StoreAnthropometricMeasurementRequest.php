<?php

namespace App\Http\Requests;

use Carbon\CarbonImmutable;

class StoreAnthropometricMeasurementRequest extends AnthropometricMeasurementRequest
{
    public function authorize(): bool
    {
        return $this->authorizeForResident('create');
    }

    public function rules(): array
    {
        return $this->measurementRules();
    }

    public function measuredAt(): CarbonImmutable
    {
        return $this->parseMeasuredAt($this->validated('measured_at'));
    }
}
