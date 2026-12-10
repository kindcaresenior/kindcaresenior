<?php

namespace App\Http\Requests;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Enums\Status;
use App\Http\Requests\Concerns\ValidatesResidentExit;
use App\Services\SystemSettingsService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreResidentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    use ValidatesResidentExit;

    protected function prepareForValidation(): void
    {
        // Today in the system time zone, the same day an exit is compared with.
        $this->mergeIfMissing(['admission_date' => app(SystemSettingsService::class)->today()]);
        $this->normalizeDischargedAt();
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'birth_date' => ['required', 'date', 'before_or_equal:today'],
            'cpf' => ['sometimes', 'nullable', 'string', 'max:14', 'regex:/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/'],
            'admission_date' => ['sometimes', 'date', 'before_or_equal:today'],
            'status' => ['sometimes', 'in:'.implode(',', ResidentStatus::values())],
            'care_status' => ['sometimes', 'in:'.implode(',', ResidentCareStatus::values())],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'room' => ['sometimes', 'nullable', 'string', 'max:255'],
            // Optional wing of the user's facility; a new link needs an active wing.
            'wing_id' => ['sometimes', 'nullable', 'integer', Rule::exists('wings', 'id')->where('facility_id', $this->user()->facility_id)->where('status', Status::Active->value)],
            'emergency_contact_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'emergency_contact_phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            ...$this->exitRules(null),
        ];
    }
}
