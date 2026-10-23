<?php

namespace App\Http\Requests\Reports;

use App\Policies\ReportPolicy;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Base date-range filter for reports (TASK-312).
 *
 * Defaults to the last 30 days (to = today, from = to - 29 days) and caps the
 * window at 366 days. Occupancy uses this request directly; the other reports
 * extend it, add their own filters and override authorize().
 */
class DateRangeRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $to = $this->input('to');
        $to = is_string($to) && $to !== '' ? $to : now()->toDateString();

        $from = $this->input('from');
        $from = is_string($from) && $from !== ''
            ? $from
            : (Carbon::hasFormat($to, 'Y-m-d')
                ? Carbon::createFromFormat('Y-m-d', $to)->subDays(29)->toDateString()
                : now()->subDays(29)->toDateString());

        $this->merge(['from' => $from, 'to' => $to]);
    }

    public function authorize(): bool
    {
        // Occupancy reads this base request directly; subclasses override with
        // their own ability. Facility-less users are rejected here (403).
        return app(ReportPolicy::class)->viewOccupancy($this->user());
    }

    public function rules(): array
    {
        return [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $from = Carbon::createFromFormat('Y-m-d', (string) $this->input('from'));
            $to = Carbon::createFromFormat('Y-m-d', (string) $this->input('to'));

            if ($from->diffInDays($to) > 366) {
                $validator->errors()->add('to', 'The date range cannot exceed 366 days.');
            }
        });
    }

    /** Start of the window (from 00:00:00). */
    public function fromDate(): Carbon
    {
        return Carbon::createFromFormat('Y-m-d', (string) $this->input('from'))->startOfDay();
    }

    /** End of the window (to 23:59:59). */
    public function toDate(): Carbon
    {
        return Carbon::createFromFormat('Y-m-d', (string) $this->input('to'))->endOfDay();
    }
}
