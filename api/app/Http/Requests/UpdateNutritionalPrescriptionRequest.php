<?php

namespace App\Http\Requests;

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\ThickeningLevel;
use Illuminate\Foundation\Http\FormRequest;

class UpdateNutritionalPrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['prohibited'],
            'diet_type' => ['sometimes', 'in:'.implode(',', DietType::values())],
            'route' => ['sometimes', 'in:'.implode(',', AdministrationRoute::values())],
            'thickening_level' => ['sometimes', 'in:'.implode(',', ThickeningLevel::values())],
            'caloric_target_kcal' => ['nullable', 'integer', 'min:0'],
            'hydration_target_ml' => ['nullable', 'integer', 'min:0'],
            'valid_from' => ['sometimes', 'date'],
            'valid_until' => ['nullable', 'date', 'after_or_equal:valid_from'],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string'],
            'facility_id' => ['prohibited'],
            'dietitian_id' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'diet_type.in' => 'The diet type must be one of: '.implode(', ', DietType::values()).'.',
            'route.in' => 'The route must be one of: '.implode(', ', AdministrationRoute::values()).'.',
            'thickening_level.in' => 'The thickening level must be one of: '.implode(', ', ThickeningLevel::values()).'.',
            'caloric_target_kcal.min' => 'The caloric target must not be negative.',
            'hydration_target_ml.min' => 'The hydration target must not be negative.',
            'valid_until.after_or_equal' => 'The valid until date must be on or after the valid from date.',
            'resident_id.prohibited' => 'The resident id cannot be changed.',
            'facility_id.prohibited' => 'The facility id is derived from the authenticated user and cannot be changed.',
            'dietitian_id.prohibited' => 'The dietitian id is derived from the authenticated user and cannot be changed.',
        ];
    }
}
