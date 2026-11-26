<?php

namespace App\Http\Requests;

use App\Models\OnCallShift;

class UpdateOnCallShiftRequest extends OnCallShiftRequest
{
    public function authorize(): bool
    {
        $shift = $this->route('on_call_shift');

        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        return $shift instanceof OnCallShift
            && $shift->facility_id === $this->user()->facility_id
            && $this->user()->can('update', $shift);
    }

    /** The resulting period is checked by OnCallShiftService. */
    public function rules(): array
    {
        return [
            'emergency_contact_id' => ['sometimes', 'required', 'integer', $this->doctorExists()],
            'user_id' => ['sometimes', 'nullable', 'integer', $this->userExists()],
            'starts_at' => ['sometimes', 'required', self::DATETIME_FORMAT],
            'ends_at' => ['sometimes', 'required', self::DATETIME_FORMAT],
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
