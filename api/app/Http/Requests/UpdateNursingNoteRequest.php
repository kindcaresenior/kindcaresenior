<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateNursingNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'note' => ['sometimes', 'required', 'string', 'max:65535'],
            'shift' => ['sometimes', 'required', 'in:manhã,tarde,noite'],
            'recorded_at' => ['sometimes', 'required', 'date', 'before_or_equal:today'],
        ];
    }
}