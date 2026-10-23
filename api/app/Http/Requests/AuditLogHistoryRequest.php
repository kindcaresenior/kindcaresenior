<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AuditLogHistoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'page' => ['integer', 'min:1'],
            'per_page' => ['integer', 'min:1', 'max:100'],
            'action' => ['nullable', 'string', Rule::in(['create', 'update', 'delete', 'view', 'export'])],
            'model_type' => ['nullable', 'array', 'min:1'],
            'model_type.*' => ['string', 'max:255'],
        ];
    }
}
