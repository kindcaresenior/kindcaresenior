<?php

namespace App\Http\Requests;

use App\Models\Resident;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreHydrationLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'resident_id' => ['required', 'integer', Rule::exists('residents', 'id')],
            'amount_ml' => ['required', 'integer', 'gt:0'],
            'recorded_at' => ['nullable', 'date', 'before_or_equal:now'],
            'facility_id' => ['prohibited'],
            'logged_by_user_id' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'amount_ml.gt' => 'The amount ml must be greater than 0.',
            'facility_id.prohibited' => 'The facility id is derived from the authenticated user and cannot be set directly.',
            'logged_by_user_id.prohibited' => 'The logged by user id is derived from the authenticated user and cannot be set directly.',
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $residentId = $this->input('resident_id');

            if ($residentId) {
                $resident = Resident::find($residentId);

                if ($resident && $resident->facility_id !== $this->user()->facility_id) {
                    $validator->errors()->add(
                        'resident_id',
                        'The resident must belong to your facility.'
                    );
                }
            }
        });
    }
}
