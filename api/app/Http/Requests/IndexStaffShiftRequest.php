<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexStaffShiftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => ['nullable', 'integer'],
            'day_of_week' => ['nullable', 'integer', 'between:0,6'],
            'role' => ['nullable', 'string', Rule::in(UserRole::values())],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
