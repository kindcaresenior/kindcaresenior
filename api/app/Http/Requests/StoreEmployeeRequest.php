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
            'wing_id' => ['nullable', 'integer', Rule::exists('wings', 'id')
                ->where('facility_id', $this->user()->facilityIdFor($this->requestedFacilityId()))
                ->where('status', Status::Active->value)],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', 'exists:facilities,id'],
            'access_enabled' => ['sometimes', 'boolean'],
            'role' => [Rule::requiredIf($this->boolean('access_enabled') && $this->input('status') === Status::Active->value), Rule::in(['nurse', 'caregiver'])],
            'password' => [Rule::requiredIf($this->boolean('access_enabled') && $this->input('status') === Status::Active->value), 'string', 'min:8'],
            'send_instructions' => ['sometimes', 'boolean'],
        ];
    }

    /** Facility sent in the payload, when it is a valid id. */
    private function requestedFacilityId(): ?int
    {
        $value = $this->input('facility_id');

        return is_numeric($value) ? (int) $value : null;
    }
}
