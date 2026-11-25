<?php

namespace App\Http\Requests;

class IndexAnthropometricMeasurementRequest extends AnthropometricMeasurementRequest
{
    public function authorize(): bool
    {
        return $this->authorizeForResident('view');
    }

    public function rules(): array
    {
        return [
            'from' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }
}
