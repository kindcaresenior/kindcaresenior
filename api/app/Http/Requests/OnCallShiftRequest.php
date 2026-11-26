<?php

namespace App\Http\Requests;

use App\Enums\EmergencyContactType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

/** Rules shared by the on-call shift write requests. */
abstract class OnCallShiftRequest extends FormRequest
{
    protected const DATETIME_FORMAT = 'date_format:Y-m-d H:i';

    /** The doctor must be an active on-call contact of the user's facility. */
    protected function doctorExists(): Exists
    {
        return Rule::exists('emergency_contacts', 'id')
            ->where('facility_id', $this->user()->facility_id)
            ->where('type', EmergencyContactType::OnCallDoctor->value)
            ->whereNull('deleted_at');
    }

    protected function userExists(): Exists
    {
        return Rule::exists('users', 'id')
            ->where('facility_id', $this->user()->facility_id)
            ->whereNull('deleted_at');
    }
}
