<?php

namespace App\Http\Requests;

use App\Models\StaffShift;
use Illuminate\Foundation\Http\FormRequest;

class StaffCoverageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewCoverage', StaffShift::class);
    }

    public function rules(): array
    {
        return [
            // Defaults to today when omitted.
            'day_of_week' => ['nullable', 'integer', 'between:0,6'],
        ];
    }
}
