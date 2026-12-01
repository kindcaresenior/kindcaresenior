<?php

namespace App\Http\Requests;

use App\Enums\EmployeePositionCode;
use App\Enums\Status;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEmployeePositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $positionId = $this->route('employee_position')?->id;

        return [
            'name' => ['sometimes', 'string', 'max:255', 'unique:employee_positions,name'.($positionId ? ','.$positionId : '')],
            'code' => ['sometimes', 'nullable', Rule::enum(EmployeePositionCode::class)],
            'description' => ['sometimes', 'nullable', 'string'],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
        ];
    }
}
