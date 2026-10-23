<?php

namespace App\Http\Requests\Reports;

use App\Policies\ReportPolicy;

/**
 * Stock position report filters (TASK-312).
 *
 * The report is a snapshot, not a time series: `from`/`to` are inherited only
 * to keep validation and the CSV filename uniform — they do not filter rows.
 */
class StockReportRequest extends DateRangeRequest
{
    /**
     * Query strings arrive as "true"/"false", which Laravel's boolean rule
     * rejects; normalize them to 1/0 before validation.
     */
    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        foreach (['below_minimum', 'controlled'] as $flag) {
            $value = $this->input($flag);

            if ($value === 'true' || $value === 'false') {
                $this->merge([$flag => $value === 'true' ? 1 : 0]);
            }
        }
    }

    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewStock($this->user());
    }

    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'below_minimum' => ['sometimes', 'boolean'],
            'expiring_in_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
            'controlled' => ['sometimes', 'boolean'],
            'search' => ['sometimes', 'string', 'max:255'],
        ]);
    }
}
