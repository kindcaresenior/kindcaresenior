<?php

namespace App\Http\Requests\Reports;

use App\Enums\MedicationScheduleStatus;
use App\Policies\ReportPolicy;
use Illuminate\Validation\Rule;

class MedicationAdherenceReportRequest extends DateRangeRequest
{
    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewMedicationAdherence($this->user());
    }

    public function rules(): array
    {
        return array_merge(parent::rules(), [
            // Scoped to the caller's facility so a foreign id never leaks the
            // existence of another institution's resident (TASK-312).
            'resident_id' => [
                'sometimes',
                'integer',
                Rule::exists('residents', 'id')
                    ->where('facility_id', $this->user()?->facility_id),
            ],
            'status' => ['sometimes', 'array', 'min:1'],
            'status.*' => ['string', Rule::in(MedicationScheduleStatus::values())],
        ]);
    }

    public function messages(): array
    {
        return [
            'status.*.in' => 'The schedule status must be one of: '
                .implode(', ', MedicationScheduleStatus::values()).'.',
        ];
    }
}
