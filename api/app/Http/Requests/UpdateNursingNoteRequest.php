<?php

namespace App\Http\Requests;

use App\Enums\Shift;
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
            'shift' => ['sometimes', 'required', 'in:'.implode(',', Shift::values())],
            'recorded_at' => ['sometimes', 'required', 'date', 'before_or_equal:today'],
        ];
    }
}
