<?php

namespace App\Http\Requests\Reports;

use App\Enums\Shift;
use App\Policies\ReportPolicy;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class NursingEvolutionReportRequest extends FormRequest
{
    private ?string $reportTimezone = null;

    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewNursingEvolutions($this->user());
    }

    protected function prepareForValidation(): void
    {
        $today = Carbon::now($this->timezone());
        $to = $this->input('to') ?: $today->toDateString();
        $from = $this->input('from');
        if (! $from && is_string($to) && Carbon::hasFormat($to, 'Y-m-d')) {
            $from = Carbon::createFromFormat('!Y-m-d', $to, $this->timezone())->subDays(29)->toDateString();
        }
        $this->merge(['from' => $from ?: $today->copy()->subDays(29)->toDateString(), 'to' => $to]);
    }

    public function rules(): array
    {
        return [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
            'resident_id' => ['sometimes', 'integer', Rule::exists('residents', 'id')->where('facility_id', $this->user()->facility_id)->whereNull('deleted_at')],
            'shift' => ['sometimes', Rule::in(Shift::values())],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['prohibited'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $from = Carbon::createFromFormat('!Y-m-d', $this->input('from'), 'UTC');
            $to = Carbon::createFromFormat('!Y-m-d', $this->input('to'), 'UTC');
            if ($from->diffInDays($to) > 365) {
                $validator->errors()->add('to', 'The date range cannot exceed 366 days.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'resident_id.integer' => 'The selected resident id is invalid.',
            'resident_id.exists' => 'The selected resident id is invalid.',
        ];
    }

    public function timezone(): string
    {
        return $this->reportTimezone ??= app(SystemSettingsService::class)->timezone();
    }

    public function start(): Carbon
    {
        return Carbon::createFromFormat('!Y-m-d', $this->input('from'), $this->timezone());
    }

    public function end(): Carbon
    {
        return Carbon::createFromFormat('!Y-m-d', $this->input('to'), $this->timezone())->addDay()->startOfDay();
    }
}
