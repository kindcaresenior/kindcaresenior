<?php

namespace App\Http\Requests;

use App\Models\Medication;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStockEntryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('medication'));
    }

    public function rules(): array
    {
        return [
            'expected_stock_unit' => ['required', 'string', 'max:50'],
            'quantity' => ['required', 'numeric', 'min:0.01', 'max:99999999.99', 'decimal:0,2'],
            'lot_number' => ['sometimes', 'nullable', 'string', 'max:100'],
            'expiration_date' => ['sometimes', 'nullable', 'date'],
            // Stock is only kept in an active location of the user's facility:
            // the location the medication ends up with must be valid. Omitting
            // the field keeps the current one, so it is required whenever the
            // current one is missing, deleted or inactive; null is never accepted.
            'storage_location_id' => [
                $this->exists('storage_location_id') || ! $this->currentLocationIsUsable() ? 'required' : 'sometimes',
                'integer',
                Rule::exists('storage_locations', 'id')
                    ->whereNull('deleted_at')->where('is_active', true)->where('facility_id', $this->user()->facility_id),
            ],
        ];
    }

    private function currentLocationIsUsable(): bool
    {
        $medication = $this->route('medication');
        // The relation leaves soft-deleted locations out.
        $location = $medication instanceof Medication ? $medication->storageLocation : null;

        return $location !== null
            && $location->is_active
            && $location->facility_id === $this->user()->facility_id;
    }
}
