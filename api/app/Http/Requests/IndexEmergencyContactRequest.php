<?php

namespace App\Http\Requests;

use App\Enums\EmergencyContactType;
use App\Models\EmergencyContact;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexEmergencyContactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', EmergencyContact::class);
    }

    public function rules(): array
    {
        return [
            'type' => ['nullable', Rule::enum(EmergencyContactType::class)],
            'resident_id' => ['nullable', 'integer'],
            'general_only' => ['nullable', 'boolean'],
        ];
    }
}
