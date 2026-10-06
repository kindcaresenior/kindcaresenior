<?php

namespace App\Http\Requests;

use App\Enums\MealType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class KitchenProductionQueryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'meal_type' => ['sometimes', 'nullable', 'string', Rule::in(MealType::values())],
        ];
    }

    public function messages(): array
    {
        return [
            'meal_type.in' => 'The meal type must be one of: '.implode(', ', MealType::values()).'.',
        ];
    }

    public function mealType(): ?MealType
    {
        $value = $this->input('meal_type');

        return $value !== null && $value !== '' ? MealType::tryFrom($value) : null;
    }
}
