<?php

namespace App\Http\Requests;

use App\Enums\FacilityUnitType;
use App\Enums\Status;
use App\Rules\Cnpj;
use Illuminate\Validation\Rule;

class UpdateFacilityRequest extends FacilityRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $facilityId = $this->route('facility')?->id;

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'cnpj' => ['bail', 'nullable', 'string', 'max:20', new Cnpj, $this->uniqueCnpj($facilityId)],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:255'],
            'state' => ['nullable', 'string', 'size:2'],
            'zip' => ['nullable', 'string', 'max:9'],
            'phone' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255'],
            'unit_type' => ['nullable', Rule::enum(FacilityUnitType::class)],
            'legal_name' => ['nullable', 'string', 'max:255'],
            'health_license' => ['nullable', 'string', 'max:255'],
            'tax_registration' => ['nullable', 'string', 'max:255'],
            'address_complement' => ['nullable', 'string', 'max:255'],
            'neighborhood' => ['nullable', 'string', 'max:255'],
            'whatsapp' => ['nullable', 'string', 'max:20'],
            'technical_manager' => ['nullable', 'string', 'max:255'],
            'bed_capacity' => ['nullable', 'integer', 'between:1,1000'],
            'attach_wing_ids' => ['sometimes', 'array'],
            'attach_wing_ids.*' => ['integer', 'distinct', 'min:1'],
            'detach_wing_ids' => ['sometimes', 'array'],
            'detach_wing_ids.*' => ['integer', 'distinct', 'min:1'],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
        ];
    }
}
