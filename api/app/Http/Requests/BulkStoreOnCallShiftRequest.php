<?php

namespace App\Http\Requests;

use App\Models\OnCallShift;

class BulkStoreOnCallShiftRequest extends OnCallShiftRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', OnCallShift::class);
    }

    public function rules(): array
    {
        return [
            'shifts' => ['required', 'array', 'min:1', 'max:31'],
            'shifts.*.emergency_contact_id' => ['required', 'integer', $this->doctorExists()],
            'shifts.*.user_id' => ['nullable', 'integer', $this->userExists()],
            'shifts.*.starts_at' => ['required', self::DATETIME_FORMAT],
            'shifts.*.ends_at' => ['required', self::DATETIME_FORMAT, 'after:shifts.*.starts_at'],
        ];
    }

    public function messages(): array
    {
        return [
            'shifts.*.emergency_contact_id.exists' => 'The selected doctor is not an on-call contact of your facility.',
            'shifts.*.user_id.exists' => 'The selected user does not belong to your facility.',
        ];
    }
}
