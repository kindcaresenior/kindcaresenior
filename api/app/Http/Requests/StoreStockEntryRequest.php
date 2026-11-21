<?php

namespace App\Http\Requests;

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
            'storage_location_id' => ['sometimes', 'nullable', 'integer', Rule::exists('storage_locations', 'id')
                ->whereNull('deleted_at')->where('facility_id', $this->user()->facility_id)],
        ];
    }
}
