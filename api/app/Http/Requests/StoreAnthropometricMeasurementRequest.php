<?php

namespace App\Http\Requests;

use Carbon\CarbonImmutable;
use Closure;

class StoreAnthropometricMeasurementRequest extends AnthropometricMeasurementRequest
{
    public function authorize(): bool
    {
        return $this->authorizeForResident('create');
    }

    public function rules(): array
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

    public function measuredAt(): CarbonImmutable
    {
        return $this->parseMeasuredAt($this->validated('measured_at'));
    }

    private function parseMeasuredAt(string $value): CarbonImmutable
    {
        return CarbonImmutable::parse($value, $this->timezone())->utc();
    }
}
