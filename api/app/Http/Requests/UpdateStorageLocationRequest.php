<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStorageLocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $storageLocation = $this->route('storage_location');

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'code' => [
                'sometimes',
                'string',
                'max:100',
                Rule::unique('storage_locations', 'code')
                    ->where('facility_id', $storageLocation->facility_id)
                    ->ignore($storageLocation->id),
            ],
            'description' => ['sometimes', 'nullable', 'string'],
            'icon' => ['sometimes', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
