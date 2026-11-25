<?php

namespace App\Http\Requests;

class LatestAnthropometricMeasurementRequest extends AnthropometricMeasurementRequest
{
    public function authorize(): bool
    {
        return $this->authorizeForResident('view');
    }

    public function rules(): array
    {
        return [];
    }
}
