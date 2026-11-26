<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreAllergyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'allergy_id' => ['required_without:name', 'integer', 'exists:allergies,id'],
            'name' => ['required_without:allergy_id', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'severity' => ['required', 'in:mild,moderate,severe'],
            'notes' => ['nullable', 'string'],
            'identified_at' => ['nullable', 'date'],
        ];
    }
}
