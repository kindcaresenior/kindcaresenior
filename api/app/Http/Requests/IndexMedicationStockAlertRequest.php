<?php

namespace App\Http\Requests;

use App\Policies\MedicationPolicy;
use Illuminate\Foundation\Http\FormRequest;

class IndexMedicationStockAlertRequest extends FormRequest
{
    public function authorize(): bool
    {
        return app(MedicationPolicy::class)->viewAny($this->user());
    }

    public function rules(): array
    {
        return [
            'status' => ['nullable', 'in:active,resolved'],
        ];
    }
}
