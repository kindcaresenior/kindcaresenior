<?php

namespace App\Http\Requests;

use App\Enums\MedicationStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Models\Medication;
use App\Models\Prescription;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function prepareForValidation(): void
    {
        if ($time = $this->input('first_dose_time')) {
            $this->merge(['first_dose_time' => substr($time, 0, 5)]);
        }
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['prohibited'],
            'medication_id' => ['sometimes', 'integer', Rule::exists('medications', 'id')->whereNull('deleted_at')],
            'author_id' => ['prohibited'],
            'prescribing_doctor' => ['nullable', 'string', 'max:255'],
            'dosage' => ['sometimes', 'string', 'max:100'],
            'dose_quantity' => ['nullable', 'numeric', 'min:0.01', 'max:99999999.99', 'decimal:0,2'],
            'expected_stock_unit' => [Rule::requiredIf(fn () => $this->input('dose_quantity') !== null), 'nullable', 'string', 'max:50'],
            'route' => ['sometimes', 'in:'.implode(',', PrescriptionRoute::values())],
            'frequency_times' => ['prohibited'],
            'frequency_type' => ['sometimes', 'in:'.implode(',', PrescriptionFrequencyType::values())],
            'interval_hours' => ['nullable', 'integer', Rule::in([4, 6, 8, 12, 24, 48]), 'prohibited_if:frequency_type,sos', 'required_if:frequency_type,fixed'],
            'first_dose_time' => ['nullable', 'date_format:H:i', 'prohibited_if:frequency_type,sos', 'required_if:frequency_type,fixed'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'instructions' => ['nullable', 'string'],
            'status' => ['sometimes', 'in:'.implode(',', PrescriptionStatus::values())],
        ];
    }

    public function messages(): array
    {
        return [
            'interval_hours.in' => 'The interval hours must be one of: 4, 6, 8, 12, 24, 48.',
            'interval_hours.required_if' => 'The interval hours field is required when frequency type is fixed.',
            'interval_hours.prohibited_if' => 'The interval hours field must be empty when frequency type is sos.',
            'first_dose_time.required_if' => 'The first dose time field is required when frequency type is fixed.',
            'first_dose_time.prohibited_if' => 'The first dose time field must be empty when frequency type is sos.',
            'frequency_times.prohibited' => 'The frequency times are calculated by the system and must not be sent.',
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $prescription = $this->route('prescription');
            $medicationId = $this->input('medication_id');

            // Re-sending the current medication must not fail when it was
            // discontinued after the prescription was written.
            if ($medicationId && $prescription instanceof Prescription
                && (int) $medicationId !== $prescription->medication_id) {
                $medication = Medication::find($medicationId);
                if ($medication && $prescription->resident->facility_id !== $medication->facility_id) {
                    $validator->errors()->add(
                        'medication_id',
                        'The medication must belong to the same facility as the resident.'
                    );
                } elseif ($medication && $medication->status !== MedicationStatus::Active) {
                    $validator->errors()->add('medication_id', 'The medication must be active.');
                }
            }
        });
    }
}
