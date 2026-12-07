<?php

namespace App\Http\Requests;

use App\Enums\MedicationStatus;
use App\Policies\MedicationPolicy;
use Illuminate\Foundation\Http\FormRequest;

class IndexMedicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return app(MedicationPolicy::class)->viewAny($this->user());
    }

    public function rules(): array
    {
        return [
            'status' => ['sometimes', 'string', 'in:'.implode(',', MedicationStatus::values())],
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }
}
