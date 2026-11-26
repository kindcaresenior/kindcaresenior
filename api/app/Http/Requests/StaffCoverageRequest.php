<?php

namespace App\Http\Requests;

use App\Models\StaffShift;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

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
            // A specific date resolves each employee's cycle week; when given
            // together with day_of_week they must agree.
            'date' => ['nullable', 'date_format:Y-m-d'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty() || ! $this->filled('date') || ! $this->filled('day_of_week')) {
                    return;
                }

                if (Carbon::parse($this->string('date')->toString())->dayOfWeek !== $this->integer('day_of_week')) {
                    $validator->errors()->add('day_of_week', 'The day of week does not match the given date.');
                }
            },
        ];
    }
}
