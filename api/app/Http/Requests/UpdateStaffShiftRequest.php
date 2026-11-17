<?php

namespace App\Http\Requests;

use App\Enums\ShiftBlockType;
use App\Models\StaffShift;
use App\Support\StaffCycle;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateStaffShiftRequest extends FormRequest
{
    public function authorize(): bool
    {
        $shift = $this->route('staff_shift');

        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        return $shift instanceof StaffShift
            && $shift->facility_id === $this->user()->facility_id
            && $this->user()->can('update', $shift);
    }

    public function rules(): array
    {
        return [
            // A block cannot be moved to another employee: delete and recreate.
            'user_id' => ['prohibited'],
            'day_of_week' => ['sometimes', 'integer', 'between:0,6'],
            'week_index' => ['sometimes', 'integer', 'between:0,'.(StaffCycle::MAX_WEEKS - 1)],
            'start_time' => ['sometimes', 'date_format:H:i'],
            'end_time' => ['sometimes', 'date_format:H:i'],
            'block_type' => ['sometimes', Rule::enum(ShiftBlockType::class)],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'user_id.prohibited' => 'A shift block cannot be reassigned to another employee.',
        ];
    }

    public function after(): array
    {
        return [
            // Overlaps are checked by StaffShiftService under a per-employee
            // lock; only the stored-vs-payload time sanity check lives here.
            function (Validator $validator): void {
                /** @var StaffShift|null $shift */
                $shift = $this->route('staff_shift');

                if ($validator->errors()->isNotEmpty() || ! $shift instanceof StaffShift) {
                    return;
                }

                // Resulting block = stored values overridden by the payload.
                $candidate = [
                    ...$shift->toArray(),
                    ...$validator->validated(),
                ];

                if (substr((string) $candidate['start_time'], 0, 5) === substr((string) $candidate['end_time'], 0, 5)) {
                    $validator->errors()->add('end_time', 'The end time must differ from the start time.');
                }
            },
        ];
    }
}
