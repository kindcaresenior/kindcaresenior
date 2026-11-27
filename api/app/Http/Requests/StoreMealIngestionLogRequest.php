<?php

namespace App\Http\Requests;

use App\Enums\IngestionStatus;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Services\SystemSettingsService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMealIngestionLogRequest extends FormRequest
{
    private ?CarbonImmutable $recordedAt = null;

    public function recordedAt(): CarbonImmutable
    {
        // The database stores timestamps in UTC with second precision.
        return $this->recordedAt ??= CarbonImmutable::parse($this->input('recorded_at'), 'UTC')->utc()->startOfSecond();
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['required', 'integer', Rule::exists('residents', 'id')],
            'prescribed_meal_id' => ['nullable', 'integer', Rule::exists('prescribed_meals', 'id')],
            'ingestion_status' => ['required', 'in:'.implode(',', IngestionStatus::values())],
            'notes' => ['nullable', 'string', 'max:1000'],
            'has_incident' => ['sometimes', 'boolean'],
            'incident_type' => ['nullable', 'string', 'max:50'],
            'recorded_at' => ['nullable', 'date', 'before_or_equal:now'],
            'facility_id' => ['prohibited'],
            'logged_by_user_id' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'ingestion_status.in' => 'The ingestion status must be one of: '.implode(', ', IngestionStatus::values()).'.',
            'facility_id.prohibited' => 'The facility id is derived from the authenticated user and cannot be set directly.',
            'logged_by_user_id.prohibited' => 'The logged by user id is derived from the authenticated user and cannot be set directly.',
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if ($validator->errors()->has('resident_id')) {
                return;
            }

            $residentId = (int) $this->input('resident_id');
            $facilityId = $this->user()->facility_id;
            $resident = Resident::find($residentId);

            if ($resident && $resident->facility_id !== $facilityId) {
                $validator->errors()->add('resident_id', 'The resident must belong to your facility.');
            }

            $prescribedMealId = $this->input('prescribed_meal_id');

            if ($prescribedMealId === null || $validator->errors()->has('prescribed_meal_id')) {
                return;
            }

            $prescription = PrescribedMeal::with('nutritionalPrescription')
                ->find((int) $prescribedMealId)?->nutritionalPrescription;

            if (! $prescription || $prescription->facility_id !== $facilityId || $prescription->resident_id !== $residentId) {
                $validator->errors()->add('prescribed_meal_id', 'The prescribed meal must belong to the same resident and facility.');

                return;
            }

            if ($validator->errors()->has('recorded_at')) {
                return;
            }

            $recordedAt = $this->recordedAt();
            $localDate = $recordedAt->setTimezone(app(SystemSettingsService::class)->timezone())->toDateString();
            $startDate = $prescription->valid_from->copy()->utc()->toDateString();
            $beforeEnd = $prescription->valid_until ? $recordedAt->lt($prescription->valid_until) : $prescription->is_active;

            if ($localDate < $startDate || ! $beforeEnd) {
                $validator->errors()->add('prescribed_meal_id', 'The dietary prescription was not valid at the time of the meal.');
            }
        });
    }
}
