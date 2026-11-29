<?php

namespace App\Http\Requests\Reports;

use App\Enums\StockMovementType;
use App\Policies\ReportPolicy;
use App\Services\SystemSettingsService;
use App\Support\LocalDateRange;
use Carbon\CarbonImmutable;
use Illuminate\Validation\Rule;

class StockMovementReportRequest extends DateRangeRequest
{
    private ?string $reportTimezone = null;

    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewStock($this->user());
    }

    protected function prepareForValidation(): void
    {
        $today = CarbonImmutable::now($this->timezone());
        $to = $this->input('to') ?? $today->toDateString();
        $from = $this->input('from');
        if ($from === null) {
            $end = is_string($to) && CarbonImmutable::hasFormat($to, 'Y-m-d')
                ? CarbonImmutable::createFromFormat('!Y-m-d', $to, 'UTC')
                : $today;
            $from = $end->subDays(29)->toDateString();
        }

        $this->merge(['from' => $from, 'to' => $to]);
    }

    public function rules(): array
    {
        return [
            ...parent::rules(),
            'to' => [
                'bail', 'required', 'date_format:Y-m-d',
                Rule::when(fn () => is_string($this->input('from')), ['after_or_equal:from']),
            ],
            'medication_id' => [
                'bail', 'sometimes', 'integer', 'min:1',
                Rule::exists('medication_stock_movements', 'medication_id')
                    ->where('facility_id', $this->user()->facility_id),
            ],
            'type' => ['sometimes', 'array', 'list', 'min:1'],
            'type.*' => ['bail', 'required', 'string', Rule::enum(StockMovementType::class)],
            'page' => [Rule::excludeIf($this->routeIs('reports.stock-movements.export')), 'sometimes', 'integer', 'min:1'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $from = CarbonImmutable::createFromFormat('!Y-m-d', $this->input('from'), 'UTC');
            $to = CarbonImmutable::createFromFormat('!Y-m-d', $this->input('to'), 'UTC');
            if ($from->diffInDays($to) > 365) {
                $validator->errors()->add('to', 'The date range cannot exceed 366 days.');
            }
        });
    }

    public function timezone(): string
    {
        return $this->reportTimezone ??= app(SystemSettingsService::class)->timezone();
    }

    public function period(): LocalDateRange
    {
        return new LocalDateRange($this->input('from'), $this->input('to'), $this->timezone());
    }
}
