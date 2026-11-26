<?php

namespace App\Http\Requests;

use App\Enums\Shift;
use App\Http\Requests\Rules\VitalSignRules;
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
            ...VitalSignRules::rules(),
            'note' => ['required', 'string', 'max:65535'],
            'shift' => ['required', 'in:'.implode(',', Shift::values())],
            // "today" alone means midnight; allow any time within today.
            'recorded_at' => ['required', 'date', 'before_or_equal:today 23:59:59'],
        ];
    }
}
