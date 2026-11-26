<?php

namespace App\Http\Requests;

use App\Enums\ShiftBlockType;
use App\Models\StaffShift;
use App\Support\StaffCycle;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStaffShiftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', StaffShift::class);
    }

    public function rules(): array
    {
        return [
            // The employee must belong to the authenticated user's facility.
            'user_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')
                    ->where('facility_id', $this->user()->facility_id)
                    ->whereNull('deleted_at'),
            ],
            'day_of_week' => ['required', 'integer', 'between:0,6'],
            // Cycle week; checked against the employee's cycle by the service.
            'week_index' => ['sometimes', 'integer', 'between:0,'.(StaffCycle::MAX_WEEKS - 1)],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'different:start_time'],
            'block_type' => ['sometimes', Rule::enum(ShiftBlockType::class)],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'user_id.exists' => 'The selected employee does not belong to your facility.',
            'end_time.different' => 'The end time must differ from the start time.',
        ];
    }
}
