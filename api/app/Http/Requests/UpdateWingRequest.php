<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\WingType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateWingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'floor' => ['sometimes', 'nullable', 'string', 'max:255'],
            'type' => ['sometimes', Rule::in(WingType::values())],
            // Only an admin deactivates wings (TASK-711), so only an admin may
            // set the status; DELETE stays the regular way to deactivate.
            'status' => $this->user()->hasRole('admin')
                ? ['sometimes', 'in:'.implode(',', Status::values())]
                : ['prohibited'],
        ];
    }
}
