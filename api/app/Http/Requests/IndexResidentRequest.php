<?php

namespace App\Http\Requests;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Policies\ResidentPolicy;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexResidentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return app(ResidentPolicy::class)->viewAny($this->user());
    }

    public function rules(): array
    {
        return [
            'status' => ['sometimes', 'string', 'in:'.implode(',', ResidentStatus::values())],
            'care_status' => ['sometimes', 'string', 'in:'.implode(',', ResidentCareStatus::values())],
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
            'birthday' => ['sometimes', 'nullable', 'date_format:m-d'],
            'birthday_period' => ['sometimes', 'nullable', Rule::in(['today', 'week', 'month'])],
            // Query strings arrive as strings, so accept the textual boolean
            // forms understood by Request::boolean() ("true"/"false"/"1"/"0"),
            // not just the numeric ones the `boolean` rule allows.
            'withTrashed' => ['sometimes', Rule::in(['true', 'false', '1', '0'])],
        ];
    }
}
