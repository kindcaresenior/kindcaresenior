<?php

namespace App\Http\Requests;

use App\Enums\Shift;
use App\Http\Requests\Rules\VitalSignRules;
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
            ...VitalSignRules::rules(),
            'note' => ['sometimes', 'required', 'string', 'max:65535'],
            'shift' => ['sometimes', 'required', 'in:'.implode(',', Shift::values())],
            // "today" alone means midnight; allow any time within today.
            'recorded_at' => ['sometimes', 'required', 'date', 'before_or_equal:today 23:59:59'],
        ];
    }

    /**
     * Laravel drops an empty array (`"vital_signs": {}`) from the validated
     * data, but here it means "remove the measurement", which differs from an
     * absent key. Keep the key whenever the client sent it.
     */
    public function validated($key = null, $default = null)
    {
        $validated = parent::validated();

        if ($this->has('vital_signs') && ! array_key_exists('vital_signs', $validated)) {
            $validated['vital_signs'] = [];
        }

        return $key === null ? $validated : data_get($validated, $key, $default);
    }
}
