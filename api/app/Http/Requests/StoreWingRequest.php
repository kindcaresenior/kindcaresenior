<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\WingType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreWingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'floor' => ['sometimes', 'nullable', 'string', 'max:255'],
            'type' => ['sometimes', Rule::in(WingType::values())],
            // Only an admin deactivates wings (TASK-711), so only an admin may
            // set the status; DELETE stays the regular way to deactivate.
            'status' => $this->user()->hasRole('admin')
                ? ['sometimes', 'in:'.implode(',', Status::values())]
                : ['prohibited'],
            // An admin may create the wing in any facility (TASK-741). An admin
            // without a facility must name one, or the wing would have none.
            // Other roles always create in their own facility.
            'facility_id' => $this->user()->hasRole('admin')
                ? [Rule::requiredIf($this->user()->facility_id === null), 'integer', Rule::exists('facilities', 'id')->whereNull('closed_at')]
                : ['exclude'],
        ];
    }

    public function messages(): array
    {
        return [
            'facility_id.required' => 'Choose the facility of the wing.',
        ];
    }
}
