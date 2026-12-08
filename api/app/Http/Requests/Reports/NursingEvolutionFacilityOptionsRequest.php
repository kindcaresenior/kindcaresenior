<?php

namespace App\Http\Requests\Reports;

use App\Policies\ReportPolicy;
use Illuminate\Foundation\Http\FormRequest;

/** Facilities the user may select in the nursing evolutions report (TASK-768a). */
class NursingEvolutionFacilityOptionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewNursingEvolutionsReport($this->user());
    }

    public function rules(): array
    {
        return [];
    }
}
