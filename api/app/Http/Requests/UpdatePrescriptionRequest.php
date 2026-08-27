<?php

namespace App\Http\Requests;

use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Models\Medication;
use App\Models\Resident;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['prohibited'],
            'medication_id' => ['sometimes', 'integer', Rule::exists('medications', 'id')],
            'prescribing_doctor' => ['nullable', 'string', 'max:255'],
            'dosage' => ['sometimes', 'string', 'max:100'],
            'route' => ['sometimes', 'in:'.implode(',', PrescriptionRoute::values())],
            'frequency_times' => ['sometimes', 'array', 'min:1'],
            'frequency_times.*' => ['sometimes', 'string', 'regex:/^([01]\d|2[0-3]):([0-5]\d)$/'],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'instructions' => ['nullable', 'string'],
            'status' => ['sometimes', 'in:'.implode(',', PrescriptionStatus::values())],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $prescription = $this->route('prescription');
            $medicationId = $this->input('medication_id');

            // If medication_id is being updated, validate against the prescription's resident
            if ($medicationId && $prescription) {
                $medication = Medication::find($medicationId);
                if ($medication && $prescription->resident->facility_id !== $medication->facility_id) {
                    $validator->errors()->add(
                        'medication_id',
                        'The medication must belong to the same facility as the resident.'
                    );
                }
            }
        });
    }
}
