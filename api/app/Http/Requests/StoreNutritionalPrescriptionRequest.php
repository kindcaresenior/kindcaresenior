<?php

namespace App\Http\Requests;

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\MealType;
use App\Enums\ThickeningLevel;
use App\Models\Resident;
use App\Services\SystemSettingsService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreNutritionalPrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['required', 'integer', Rule::exists('residents', 'id')],
            'diet_type' => ['required', 'in:'.implode(',', DietType::values())],
            'route' => ['sometimes', 'in:'.implode(',', AdministrationRoute::values())],
            'thickening_level' => ['sometimes', 'in:'.implode(',', ThickeningLevel::values())],
            'caloric_target_kcal' => ['nullable', 'integer', 'min:0'],
            'hydration_target_ml' => ['nullable', 'integer', 'min:0'],
            'valid_from' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.app(SystemSettingsService::class)->today()],
            'valid_until' => ['missing'],
            'is_active' => ['missing'],
            'notes' => ['nullable', 'string'],
            'facility_id' => ['prohibited'],
            'dietitian_id' => ['prohibited'],
            'meals' => ['sometimes', 'array'],
            'meals.*.meal_type' => ['required', 'in:'.implode(',', MealType::values())],
            'meals.*.scheduled_time' => ['required', 'date_format:H:i'],
            'meals.*.caregiver_instructions' => ['nullable', 'string'],
            'meals.*.items' => ['sometimes', 'array'],
            'meals.*.items.*.item_description' => ['required', 'string'],
            'meals.*.items.*.preparation_notes' => ['nullable', 'string'],
            'meals.*.items.*.is_substitution' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'resident_id.required' => 'The resident id field is required.',
            'resident_id.exists' => 'The selected resident does not exist.',
            'diet_type.required' => 'The diet type field is required.',
            'diet_type.in' => 'The diet type must be one of: '.implode(', ', DietType::values()).'.',
            'route.in' => 'The route must be one of: '.implode(', ', AdministrationRoute::values()).'.',
            'thickening_level.in' => 'The thickening level must be one of: '.implode(', ', ThickeningLevel::values()).'.',
            'caloric_target_kcal.min' => 'The caloric target must not be negative.',
            'hydration_target_ml.min' => 'The hydration target must not be negative.',
            'valid_from.required' => 'The valid from field is required.',
            'valid_from.date_format' => 'The valid from date must use the format YYYY-MM-DD.',
            'valid_from.before_or_equal' => 'The valid from date cannot be in the future.',
            'valid_until.missing' => 'The valid until field is not allowed; a new prescription never has an end date.',
            'is_active.missing' => 'The is active field is not allowed; a new prescription is always active.',
            'facility_id.prohibited' => 'The facility id is derived from the authenticated user and cannot be set directly.',
            'dietitian_id.prohibited' => 'The dietitian id is derived from the authenticated user and cannot be set directly.',
            'meals.*.meal_type.in' => 'The meal type must be one of: '.implode(', ', MealType::values()).'.',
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
        });
    }
}
