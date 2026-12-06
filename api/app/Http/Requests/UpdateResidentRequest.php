<?php

namespace App\Http\Requests;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Http\Requests\Concerns\ValidatesResidentExit;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateResidentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    use ValidatesResidentExit;

    protected function prepareForValidation(): void
    {
        $this->normalizeDischargedAt();
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'birth_date' => ['sometimes', 'required', 'date', 'before_or_equal:today'],
            'cpf' => ['sometimes', 'nullable', 'string', 'max:14', 'regex:/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/'],
            'admission_date' => ['sometimes', 'date', 'before_or_equal:today'],
            'status' => ['sometimes', 'in:'.implode(',', ResidentStatus::values())],
            'care_status' => ['sometimes', 'in:'.implode(',', ResidentCareStatus::values())],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'room' => ['sometimes', 'nullable', 'string', 'max:255'],
            // Optional wing of the user's facility. Keeping the current wing is
            // allowed even when detached; the service decides and clears it.
            'wing_id' => ['sometimes', 'nullable', 'integer', ...$this->wingRule()],
            'emergency_contact_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'emergency_contact_phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            ...$this->exitRules($this->route('resident')),
        ];
    }

    /** @return array<int, mixed> */
    private function wingRule(): array
    {
        $resident = $this->route('resident');
        $sent = $this->input('wing_id');

        if ($resident !== null && $sent !== null && (int) $sent === (int) $resident->wing_id) {
            return [];
        }

        return [Rule::exists('wings', 'id')->where('facility_id', $this->user()->facility_id)];
    }
}
