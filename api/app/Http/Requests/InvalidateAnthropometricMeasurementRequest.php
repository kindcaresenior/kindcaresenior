<?php

namespace App\Http\Requests;

class InvalidateAnthropometricMeasurementRequest extends AnthropometricMeasurementRequest
{
    public function authorize(): bool
    {
        return $this->authorizeForResident('invalidate');
    }

    public function rules(): array
    {
        $rules = [
            'reason' => ['required', 'string', 'min:5', 'max:255'],
            'replacement' => ['sometimes', 'required', 'array'],
        ];

        if ($this->has('replacement')) {
            foreach ($this->measurementRules() as $field => $fieldRules) {
                $rules["replacement.{$field}"] = $fieldRules;
            }
        }

        return $rules;
    }

    public function replacement(): ?array
    {
        $replacement = $this->validated('replacement');
        if ($replacement !== null) {
            $replacement['measured_at'] = $this->parseMeasuredAt($replacement['measured_at']);
        }

        return $replacement;
    }
}
