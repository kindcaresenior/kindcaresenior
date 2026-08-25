<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateHealthRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'condition' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'diagnosed_at' => ['sometimes', 'nullable', 'date', 'before_or_equal:today'],
            'status' => ['sometimes', 'in:ativo,resolvido,em acompanhamento'],
        ];
    }
}
