<?php

namespace App\Http\Requests;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Models\Medication;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMedicationRequest extends FormRequest
{
    // Authorize before validating: a user who cannot create medications gets
    // 403 whatever the payload, never a 422 about the initial stock fields.
    public function authorize(): bool
    {
        return $this->user()->can('create', Medication::class);
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'active_ingredient' => ['nullable', 'string', 'max:255'],
            'form' => ['sometimes', 'in:'.implode(',', MedicationForm::values())],
            'stock_quantity' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'stock_unit' => ['sometimes', 'string', 'max:50'],
            'minimum_stock_threshold' => ['sometimes', 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'dosage' => ['nullable', 'string', 'max:100'],
            'storage_conditions' => ['nullable', 'string', 'max:100'],
            'prescription_type' => ['nullable', 'string', 'max:100'],
            'instructions' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', 'in:'.implode(',', MedicationStatus::values())],
            ...$this->initialStockRules(),
        ];
    }

    /**
     * Lot, expiration and storage location are required only with an initial
     * stock. Without one they get no rule, so validated() drops them.
     */
    private function initialStockRules(): array
    {
        if (! $this->hasInitialStock()) {
            return [];
        }

        return [
            // Stock cannot be added to a discontinued medication (same rule as
            // the stock entry), so it must be created active to receive stock.
            'status' => ['sometimes', 'in:'.implode(',', MedicationStatus::values()), Rule::notIn([MedicationStatus::Discontinued->value])],
            'lot_number' => ['required', 'string', 'max:100'],
            'expiration_date' => ['required', 'date'],
            // Stock is only kept in an active location of the user's facility.
            'storage_location_id' => ['required', 'integer', Rule::exists('storage_locations', 'id')
                ->whereNull('deleted_at')->where('is_active', true)->where('facility_id', $this->user()->facility_id)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.not_in' => 'A medication with initial stock cannot be created as discontinued.',
        ];
    }

    private function hasInitialStock(): bool
    {
        $quantity = $this->input('stock_quantity');

        return is_numeric($quantity) && (float) $quantity > 0;
    }
}
