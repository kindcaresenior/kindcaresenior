<?php

namespace App\Http\Requests;

use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Models\Medication;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'medication_id' => ['required', 'integer', Rule::exists('medications', 'id')],
            'prescribing_doctor' => ['nullable', 'string', 'max:255'],
            'dosage' => ['required', 'string', 'max:100'],
            'route' => ['required', 'in:'.implode(',', PrescriptionRoute::values())],
            'frequency_times' => ['required', 'array', 'min:1'],
            'frequency_times.*' => ['required', 'string', 'regex:/^([01]\d|2[0-3]):([0-5]\d)$/'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'instructions' => ['nullable', 'string'],
            'status' => ['sometimes', 'in:'.implode(',', PrescriptionStatus::values())],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $resident = $this->route('resident');
            $medicationId = $this->input('medication_id');

            if ($resident && $medicationId) {
                $medication = Medication::find($medicationId);

                if ($medication && $resident->facility_id !== $medication->facility_id) {
                    $validator->errors()->add(
                        'medication_id',
                        'The medication must belong to the same facility as the resident.'
                    );
                }
            }
        });
    }
}
