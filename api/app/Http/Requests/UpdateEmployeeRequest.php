<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Rules\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEmployeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $employeeId = $this->route('employee')?->id;

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', 'unique:employees,email'.($employeeId ? ','.$employeeId : '')],
            'cpf' => ['sometimes', 'string', new Cpf, 'unique:employees,cpf'.($employeeId ? ','.$employeeId : '')],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'birth_date' => ['sometimes', 'date'],
            'admission_date' => ['sometimes', 'nullable', 'date'],
            'position_id' => ['sometimes', 'integer', Rule::exists('employee_positions', 'id')],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
            'registry' => ['sometimes', 'nullable', 'string', 'max:255'],
            'wing_id' => ['sometimes', 'nullable', 'integer', Rule::exists('wings', 'id')],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', 'exists:facilities,id'],
            'access_enabled' => ['sometimes', 'boolean'],
            'role' => ['required_if:access_enabled,true', Rule::in(['nurse', 'caregiver'])],
            'password' => ['nullable', 'string', 'min:8'],
            'send_instructions' => ['sometimes', 'boolean'],
        ];
    }
}
