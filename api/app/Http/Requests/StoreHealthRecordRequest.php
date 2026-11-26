<?php

namespace App\Http\Requests;

use App\Enums\HealthRecordCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreHealthRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'category' => ['nullable', Rule::enum(HealthRecordCategory::class)],
            'condition' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'diagnosed_at' => ['nullable', 'date', 'before_or_equal:today'],
            'status' => ['nullable', 'in:active,resolved,in_monitoring'],
        ];
    }
}
