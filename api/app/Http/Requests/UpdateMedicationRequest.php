<?php

namespace App\Http\Requests;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Models\StorageLocation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMedicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'active_ingredient' => ['nullable', 'string', 'max:255'],
            'form' => ['sometimes', 'in:'.implode(',', MedicationForm::values())],
            'stock_quantity' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'expected_stock_quantity' => ['sometimes', Rule::prohibitedIf(fn () => ! $this->exists('stock_quantity')), 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'expected_stock_unit' => ['required_with:stock_quantity', 'string', 'max:50'],
            'stock_unit' => ['sometimes', 'string', 'max:50'],
            'minimum_stock_threshold' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'dosage' => ['nullable', 'string', 'max:100'],
            'storage_conditions' => ['nullable', 'string', 'max:100'],
            'storage_location_id' => ['sometimes', 'nullable', 'integer', 'exists:storage_locations,id'],
            'lot_number' => ['nullable', 'string', 'max:100'],
            'expiration_date' => ['nullable', 'date'],
            'prescription_type' => ['nullable', 'string', 'max:100'],
            'instructions' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', 'in:'.implode(',', MedicationStatus::values())],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $storageLocationId = $this->input('storage_location_id');
            $current = $this->route('medication')?->storage_location_id;

            // Moving to another location requires an active, non-deleted one of
            // the user's facility; keeping the current one is always allowed.
            // Skip the lookup when the field already failed (e.g. an array).
            if ($validator->errors()->has('storage_location_id') || ! is_numeric($storageLocationId)) {
                return;
            }

            if ((int) $storageLocationId !== (int) $current) {
                $storageLocation = StorageLocation::find($storageLocationId);

                if (! $storageLocation || $storageLocation->facility_id !== $this->user()->facility_id) {
                    $validator->errors()->add(
                        'storage_location_id',
                        'The storage location must belong to the same facility as the user.'
                    );
                } elseif (! $storageLocation->is_active) {
                    $validator->errors()->add(
                        'storage_location_id',
                        'The storage location must be active.'
                    );
                }
            }
        });
    }
}
