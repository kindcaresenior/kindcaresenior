<?php

namespace App\Http\Requests;

use App\Enums\HealthRecordCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateHealthRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'category' => ['sometimes', 'required', Rule::enum(HealthRecordCategory::class)],
            'condition' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'diagnosed_at' => ['sometimes', 'nullable', 'date', 'before_or_equal:today'],
            'status' => ['sometimes', 'in:active,resolved,in_monitoring'],
        ];
    }
}
