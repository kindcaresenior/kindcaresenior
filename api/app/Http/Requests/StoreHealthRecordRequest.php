<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreHealthRecordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'condition' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'diagnosed_at' => ['nullable', 'date', 'before_or_equal:today'],
            'status' => ['nullable', 'in:ativo,resolvido,em acompanhamento'],
        ];
    }
}
