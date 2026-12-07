<?php

namespace App\Http\Requests;

use App\Models\StaffShift;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CopyStaffScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $actor = $this->user();

        if (! $actor->can('copySchedule', StaffShift::class)) {
            return false;
        }

        // The policy only receives the actor. Check both employees here to
        // return a 403 before validation when either belongs to another facility.
        $ids = collect([$this->input('source_user_id'), $this->input('target_user_id')])
            // Malformed values (arrays, objects...) are skipped, never cast:
            // the rules below turn them into a 422.
            ->filter(fn ($id) => is_int($id) || (is_string($id) && ctype_digit($id)))
            ->map(fn ($id) => (int) $id);

        return ! User::query()
            ->whereIn('id', $ids)
            ->where('facility_id', '!=', $actor->facility_id)
            ->exists();
    }

    public function rules(): array
    {
        return [
            'source_user_id' => ['required', 'integer', Rule::exists('users', 'id')->whereNull('deleted_at')],
            'target_user_id' => [
                'required',
                'integer',
                'different:source_user_id',
                Rule::exists('users', 'id')->whereNull('deleted_at'),
            ],
            // Omit to copy the whole weekly grid.
            'day_of_week' => ['nullable', 'integer', 'between:0,6'],
            // Only for a whole-schedule copy of a 2-week cycle: the Sunday that
            // starts cycle week 0 on the target (e.g. the opposite alternation
            // of the source). Defaults to the source's anchor.
            'anchor_date' => ['nullable', 'date_format:Y-m-d', Rule::prohibitedIf(fn () => $this->filled('day_of_week'))],
        ];
    }

    public function messages(): array
    {
        return [
            'target_user_id.different' => 'The target employee must differ from the source employee.',
        ];
    }
}
