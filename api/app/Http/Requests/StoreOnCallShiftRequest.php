<?php

namespace App\Http\Requests;

use App\Models\OnCallShift;

class StoreOnCallShiftRequest extends OnCallShiftRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', OnCallShift::class);
    }

    public function rules(): array
    {
        return [
            'emergency_contact_id' => ['required', 'integer', $this->doctorExists()],
            'user_id' => ['nullable', 'integer', $this->userExists()],
            'starts_at' => ['required', self::DATETIME_FORMAT],
            'ends_at' => ['required', self::DATETIME_FORMAT, 'after:starts_at'],
        ];
    }

    public function messages(): array
    {
        return [
            'emergency_contact_id.exists' => 'The selected doctor is not an on-call contact of your facility.',
            'user_id.exists' => 'The selected user does not belong to your facility.',
        ];
    }
}
