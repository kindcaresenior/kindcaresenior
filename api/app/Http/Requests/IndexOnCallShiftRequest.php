<?php

namespace App\Http\Requests;

use App\Models\OnCallShift;
use Illuminate\Foundation\Http\FormRequest;

class IndexOnCallShiftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', OnCallShift::class);
    }

    public function rules(): array
    {
        return [
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ];
    }
}
