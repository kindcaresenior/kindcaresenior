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
            'wing_id' => ['sometimes', 'nullable', 'integer', ...$this->wingRule()],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', 'exists:facilities,id'],
            'access_enabled' => ['sometimes', 'boolean'],
            'role' => [Rule::requiredIf($this->boolean('access_enabled') && ($this->input('status') ?? $this->route('employee')?->status?->value) === Status::Active->value), Rule::in(['nurse', 'caregiver'])],
            'password' => ['nullable', 'string', 'min:8'],
            'send_instructions' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<int, mixed> */
    private function wingRule(): array
    {
        $employee = $this->route('employee');
        $sent = $this->input('wing_id');

        if ($employee !== null && $sent !== null && (int) $sent === (int) $employee->wing_id) {
            return [];
        }

        return [Rule::exists('wings', 'id')->where('facility_id', $this->finalFacilityId())];
    }

    /**
     * Facility the employee will belong to after this request: the one an
     * admin sends or, without it, the employee's current facility.
     */
    private function finalFacilityId(): ?int
    {
        $value = $this->input('facility_id');

        if ($this->user()->hasRole('admin') && is_numeric($value)) {
            return (int) $value;
        }

        return $this->route('employee')?->facility_id;
    }
}
