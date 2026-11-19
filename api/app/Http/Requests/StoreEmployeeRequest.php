<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Rules\Cpf;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEmployeeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:employees,email'],
            'cpf' => ['required', 'string', new Cpf, 'unique:employees,cpf'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'birth_date' => ['required', 'date'],
            'admission_date' => ['sometimes', 'nullable', 'date'],
            'position_id' => ['required', 'integer', Rule::exists('employee_positions', 'id')->where('status', Status::Active->value)],
            'status' => ['required', 'in:'.implode(',', Status::values())],
            'registry' => ['sometimes', 'nullable', 'string', 'max:255'],
            'wing_id' => ['nullable', 'integer', Rule::exists('wings', 'id')->where('status', Status::Active->value)],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', 'exists:facilities,id'],
            'access_enabled' => ['sometimes', 'boolean'],
            'role' => ['required_if:access_enabled,true', Rule::in(['nurse', 'caregiver'])],
            'password' => ['required_if:access_enabled,true', 'string', 'min:8'],
            'send_instructions' => ['sometimes', 'boolean'],
        ];
    }
}
