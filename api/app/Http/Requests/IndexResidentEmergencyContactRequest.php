<?php

namespace App\Http\Requests;

use App\Models\EmergencyContact;
use Illuminate\Foundation\Http\FormRequest;

class IndexResidentEmergencyContactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', EmergencyContact::class);
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'min:3', 'max:255'],
        ];
    }
}
