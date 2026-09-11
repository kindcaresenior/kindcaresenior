<?php

namespace App\Http\Requests;

use App\Enums\Status;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEmployeePositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255', 'unique:employee_positions,name'],
            'description' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
        ];
    }
}