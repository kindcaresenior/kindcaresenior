<?php

namespace App\Http\Requests\Reports;

use App\Enums\DietType;
use App\Enums\MealType;
use App\Policies\ReportPolicy;
use Illuminate\Validation\Rule;

class NutritionReportRequest extends DateRangeRequest
{
    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewNutrition($this->user());
    }

    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'diet_type' => ['sometimes', Rule::enum(DietType::class)],
            'meal_type' => ['sometimes', Rule::enum(MealType::class)],
        ]);
    }
}
