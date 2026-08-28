<?php

namespace App\Http\Requests;

use App\Enums\Shift;
use Illuminate\Foundation\Http\FormRequest;

class StoreNursingNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'note' => ['required', 'string', 'max:65535'],
            'shift' => ['required', 'in:'.implode(',', Shift::values())],
            'recorded_at' => ['required', 'date', 'before_or_equal:today'],
        ];
    }
}
