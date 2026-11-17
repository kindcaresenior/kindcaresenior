<?php

namespace App\Http\Requests;

use App\Enums\ShiftBlockType;
use App\Models\StaffShift;
use App\Models\User;
use App\Support\StaffShiftOverlap;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SyncStaffWeeklyScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $employee = $this->route('user');

        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        return $employee instanceof User
            && $employee->facility_id === $this->user()->facility_id
            && $this->user()->can('syncWeekly', [StaffShift::class, $employee]);
    }

    public function rules(): array
    {
        /** @var User|null $employee */
        $employee = $this->route('user');

        return [
            // `present` (not `required`): an empty array clears the week.
            'blocks' => ['present', 'array', 'max:100'],
            // Existing blocks being kept/updated; must belong to this employee.
            'blocks.*.id' => [
                'nullable',
                'integer',
                'distinct',
                Rule::exists('staff_shifts', 'id')
                    ->where('user_id', $employee?->id)
                    ->whereNull('deleted_at'),
            ],
            'blocks.*.day_of_week' => ['required', 'integer', 'between:0,6'],
            'blocks.*.start_time' => ['required', 'date_format:H:i'],
            'blocks.*.end_time' => ['required', 'date_format:H:i'],
            'blocks.*.block_type' => ['sometimes', Rule::enum(ShiftBlockType::class)],
            'blocks.*.is_active' => ['sometimes', 'boolean'],
            'blocks.*.notes' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'blocks.*.id.exists' => 'The block does not belong to this employee.',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $blocks = $validator->validated()['blocks'];

                foreach ($blocks as $index => $block) {
                    if ($block['start_time'] === $block['end_time']) {
                        $validator->errors()->add(
                            "blocks.{$index}.end_time",
                            'The end time must differ from the start time.'
                        );
                    }
                }

                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $conflict = StaffShiftOverlap::firstConflict($blocks);

                if ($conflict !== null) {
                    $validator->errors()->add(
                        "blocks.{$conflict[1]}.start_time",
                        "Block {$conflict[1]} overlaps block {$conflict[0]}."
                    );
                }
            },
        ];
    }
}
