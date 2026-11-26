<?php

namespace App\Http\Requests;

class IndexAnthropometricMeasurementRequest extends AnthropometricMeasurementRequest
{
    protected function prepareForValidation(): void
    {
        $value = $this->input('include_invalid');
        if ($value === 'true' || $value === 'false') {
            $this->merge(['include_invalid' => $value === 'true']);
        }
    }

    public function authorize(): bool
    {
        return $this->authorizeForResident('view');
    }

    public function rules(): array
    {
        return [
            'from' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'required', 'date_format:Y-m-d', 'after_or_equal:from'],
            'include_invalid' => ['sometimes', 'required', 'boolean'],
        ];
    }
}
