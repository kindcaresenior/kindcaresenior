<?php

namespace App\Http\Requests;

use App\Enums\MedicationScheduleStatus;
use Illuminate\Foundation\Http\FormRequest;

class UpdateMedicationScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'in:'.implode(',', MedicationScheduleStatus::values())],
            'notes' => ['nullable', 'string', 'max:65535'],
        ];
    }
}
