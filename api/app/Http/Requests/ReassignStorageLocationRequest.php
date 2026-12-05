<?php

namespace App\Http\Requests;

use App\Models\StorageLocation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReassignStorageLocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('storage_location'));
    }

    public function rules(): array
    {
        /** @var StorageLocation $source */
        $source = $this->route('storage_location');

        return [
            'target_storage_location_id' => [
                'required',
                'integer',
                Rule::notIn([$source->id]),
                Rule::exists('storage_locations', 'id')
                    ->where('facility_id', $source->facility_id)
                    ->where('is_active', true)
                    ->whereNull('deleted_at'),
            ],
            'medication_ids' => ['sometimes', 'array', 'min:1'],
            'medication_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('medications', 'id')
                    ->where('facility_id', $source->facility_id)
                    ->where('storage_location_id', $source->id)
                    ->whereNull('deleted_at'),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'target_storage_location_id.not_in' => 'The target storage location must differ from the source.',
            'target_storage_location_id.exists' => 'The target storage location must be active and belong to the same facility.',
            'medication_ids.*.exists' => 'Each medication must be linked to the source storage location.',
        ];
    }
}
