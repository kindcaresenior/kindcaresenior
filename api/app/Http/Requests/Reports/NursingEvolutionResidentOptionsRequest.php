<?php

namespace App\Http\Requests\Reports;

use App\Http\Requests\Reports\Concerns\SelectsNursingEvolutionFacility;
use Illuminate\Foundation\Http\FormRequest;

/** Resident search of the nursing evolutions report, in the selected facility (TASK-768a). */
class NursingEvolutionResidentOptionsRequest extends FormRequest
{
    use SelectsNursingEvolutionFacility;

    public function authorize(): bool
    {
        return $this->authorizeFacilitySelection();
    }

    public function rules(): array
    {
        return [
            ...$this->facilityRules(),
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }
}
