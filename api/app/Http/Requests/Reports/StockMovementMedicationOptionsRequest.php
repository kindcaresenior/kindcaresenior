<?php

namespace App\Http\Requests\Reports;

use App\Policies\ReportPolicy;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StockMovementMedicationOptionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewStock($this->user());
    }

    public function rules(): array
    {
        return [
            'search' => [Rule::excludeIf($this->has('ids')), 'sometimes', 'nullable', 'string', 'max:255'],
            'ids' => ['sometimes', 'array', 'list', 'max:50'],
            'ids.*' => ['bail', 'required', 'integer', 'min:1'],
        ];
    }
}
