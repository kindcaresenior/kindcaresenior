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

        // Employees of another facility are forbidden (403), not "invalid".
        // `Gate::before` lets admins bypass Policies, so it is checked here.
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
        ];
    }

    public function messages(): array
    {
        return [
            'target_user_id.different' => 'The target employee must differ from the source employee.',
        ];
    }
}
