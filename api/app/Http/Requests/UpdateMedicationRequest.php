<?php

namespace App\Http\Requests;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use Illuminate\Foundation\Http\FormRequest;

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
            'stock_quantity' => ['sometimes', 'numeric', 'min:0'],
            'stock_unit' => ['sometimes', 'string', 'max:50'],
            'minimum_stock_threshold' => ['sometimes', 'numeric', 'min:0'],
            'status' => ['sometimes', 'in:'.implode(',', MedicationStatus::values())],
        ];
    }
}
