<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class HydrationDailyTotalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date' => ['sometimes', 'nullable', 'date', 'date_format:Y-m-d'],
        ];
    }
}
