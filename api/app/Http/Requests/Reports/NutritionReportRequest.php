<?php

namespace App\Http\Requests\Reports;

use App\Enums\DietType;
use App\Enums\MealType;
use App\Policies\ReportPolicy;
use App\Services\SystemSettingsService;
use App\Support\LocalDateRange;
use Carbon\CarbonImmutable;
use Illuminate\Validation\Rule;

/**
 * Nutrition report filters (TASK-312). The period is made of civil dates in
 * the system time zone (TASK-728d): defaults use today's local date, and the
 * query runs from the local midnight of `from` to the local midnight after
 * `to`. The shared DateRangeRequest keeps its UTC behaviour for the other
 * reports.
 */
class NutritionReportRequest extends DateRangeRequest
{
    private ?string $reportTimezone = null;

    private ?LocalDateRange $reportPeriod = null;

    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewNutrition($this->user());
    }

    /**
     * Fills only omitted dates. A value sent in another shape (an array, a
     * wrong format) is kept as it is, so validation answers 422 instead of
     * silently reporting a different period.
     */
    protected function prepareForValidation(): void
    {
        $to = $this->input('to');
        if ($this->omitted($to)) {
            $to = CarbonImmutable::now($this->timezone())->toDateString();
        }

        $from = $this->input('from');
        if ($this->omitted($from)) {
            // 29 calendar days before `to`; an invalid `to` fails validation anyway.
            $base = is_string($to) && CarbonImmutable::hasFormat($to, 'Y-m-d')
                ? CarbonImmutable::createFromFormat('!Y-m-d', $to, 'UTC')
                : CarbonImmutable::now($this->timezone());
            $from = $base->subDays(29)->toDateString();
        }

        $this->merge(['from' => $from, 'to' => $to]);
    }

    private function omitted(mixed $value): bool
    {
        return $value === null || $value === '';
    }

    public function rules(): array
    {
        return array_merge(parent::rules(), [
            // `after_or_equal:from` throws a TypeError when `from` is an array
            // (the framework passes it to DateTime::createFromFormat), so the
            // order is only compared once `from` is a string; `from` itself
            // still fails date_format with 422.
            'to' => [
                'required',
                'date_format:Y-m-d',
                Rule::when(fn () => is_string($this->input('from')), ['after_or_equal:from']),
            ],
            'diet_type' => ['sometimes', Rule::enum(DietType::class)],
            'meal_type' => ['sometimes', Rule::enum(MealType::class)],
        ]);
    }

    /** One system time zone per request, for the defaults and the period. */
    public function timezone(): string
    {
        return $this->reportTimezone ??= app(SystemSettingsService::class)->timezone();
    }

    /** Only valid after validation: the dates are known to be Y-m-d. */
    public function period(): LocalDateRange
    {
        return $this->reportPeriod ??= new LocalDateRange(
            (string) $this->input('from'),
            (string) $this->input('to'),
            $this->timezone(),
        );
    }
}
