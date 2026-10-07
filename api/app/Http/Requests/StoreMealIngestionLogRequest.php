<?php

namespace App\Http\Requests;

use App\Enums\IngestionStatus;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMealIngestionLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['required', 'integer', Rule::exists('residents', 'id')],
            'prescribed_meal_id' => ['nullable', 'integer', Rule::exists('prescribed_meals', 'id')],
            'ingestion_status' => ['required', 'in:'.implode(',', IngestionStatus::values())],
            'notes' => ['nullable', 'string', 'max:1000'],
            'has_incident' => ['sometimes', 'boolean'],
            'incident_type' => ['nullable', 'string', 'max:50'],
            'recorded_at' => ['nullable', 'date', 'before_or_equal:now'],
            'facility_id' => ['prohibited'],
            'logged_by_user_id' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'ingestion_status.in' => 'The ingestion status must be one of: '.implode(', ', IngestionStatus::values()).'.',
            'facility_id.prohibited' => 'The facility id is derived from the authenticated user and cannot be set directly.',
            'logged_by_user_id.prohibited' => 'The logged by user id is derived from the authenticated user and cannot be set directly.',
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $residentId = $this->input('resident_id');

            if ($residentId) {
                $resident = Resident::find($residentId);

                if ($resident && $resident->facility_id !== $this->user()->facility_id) {
                    $validator->errors()->add(
                        'resident_id',
                        'The resident must belong to your facility.'
                    );
                }
            }

            $prescribedMealId = $this->input('prescribed_meal_id');

            if ($prescribedMealId) {
                $meal = PrescribedMeal::with('nutritionalPrescription')->find($prescribedMealId);

                if ($meal && (
                    $meal->nutritionalPrescription->facility_id !== $this->user()->facility_id
                    || $meal->nutritionalPrescription->resident_id !== $residentId
                )) {
                    $validator->errors()->add(
                        'prescribed_meal_id',
                        'The prescribed meal must belong to the same resident and facility.'
                    );
                }
            }
        });
    }
}
