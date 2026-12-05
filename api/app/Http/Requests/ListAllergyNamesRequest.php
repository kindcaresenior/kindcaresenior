<?php

namespace App\Http\Requests;

use App\Policies\AllergyPolicy;
use Illuminate\Foundation\Http\FormRequest;

class ListAllergyNamesRequest extends FormRequest
{
    // Runs before the rules: a role without access gets 403 even with an
    // invalid query.
    public function authorize(): bool
    {
        return app(AllergyPolicy::class)->viewNames($this->user());
    }

    public function rules(): array
    {
        return [
            'resident_ids' => ['required', 'array', 'min:1', 'max:100'],
            'resident_ids.*' => ['integer', 'distinct'],
        ];
    }

    public function messages(): array
    {
        return [
            'resident_ids.max' => 'Ask for at most 100 residents at a time.',
        ];
    }

    /** @return list<int> */
    public function residentIds(): array
    {
        return array_map('intval', $this->validated('resident_ids'));
    }
}
