<?php

namespace App\Http\Requests\Reports;

use App\Policies\ReportPolicy;
use App\Services\SystemSettingsService;
use App\Support\ResidentEvolutionPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ResidentEvolutionReportRequest extends FormRequest
{
    private ?string $timezone = null;

    private ?ResidentEvolutionPeriod $reportPeriod = null;

    public function authorize(): bool
    {
        return app(ReportPolicy::class)->viewResidentEvolution($this->user());
    }

    protected function prepareForValidation(): void
    {
        $today = CarbonImmutable::now($this->timezone())->toDateString();
        $to = $this->missing('to') ? $today : $this->input('to');
        $this->mergeIfMissing(['to' => $today]);

        if ($this->missing('from') && is_string($to) && CarbonImmutable::hasFormat($to, 'Y-m-d')) {
            $this->merge(['from' => CarbonImmutable::createFromFormat('!Y-m-d', $to, 'UTC')->subDays(29)->toDateString()]);
        }
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['bail', 'required', 'integer', Rule::exists('residents', 'id')->where('facility_id', $this->user()->facility_id)->whereNull('deleted_at')],
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }

    public function messages(): array
    {
        return [
            'resident_id.integer' => 'The selected resident id is invalid.',
            'resident_id.exists' => 'The selected resident id is invalid.',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isEmpty() && $this->period()->days > 90) {
                    $validator->errors()->add('to', 'The date range cannot exceed 90 days.');
                }
            },
        ];
    }

    public function residentId(): int
    {
        return (int) $this->validated('resident_id');
    }

    public function period(): ResidentEvolutionPeriod
    {
        return $this->reportPeriod ??= new ResidentEvolutionPeriod($this->input('from'), $this->input('to'), $this->timezone());
    }

    private function timezone(): string
    {
        return $this->timezone ??= app(SystemSettingsService::class)->timezone();
    }
}
