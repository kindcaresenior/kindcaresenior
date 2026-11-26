<?php

namespace App\Http\Requests;

use App\Models\SystemSetting;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSystemSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', SystemSetting::class);
    }

    public function rules(): array
    {
        return [
            'medication_early_minutes' => ['required', 'integer', 'min:0', 'max:1440'],
            'medication_late_minutes' => ['required', 'integer', 'min:0', 'max:1440'],
            'default_timezone' => ['required', 'timezone'],
        ];
    }
}
