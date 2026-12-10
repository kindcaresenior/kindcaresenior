<?php

namespace App\Http\Requests;

use App\Policies\MedicationSchedulePolicy;
use Illuminate\Foundation\Http\FormRequest;

class IndexMedicationScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return app(MedicationSchedulePolicy::class)->viewAny($this->user());
    }

    public function rules(): array
    {
        return [
            'date' => ['nullable', 'date_format:Y-m-d'],
            'status' => ['nullable', 'in:pending,administered,late,cancelled'],
            'resident_id' => ['nullable', 'integer', 'exists:residents,id'],
        ];
    }
}
