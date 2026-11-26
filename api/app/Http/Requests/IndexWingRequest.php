<?php

namespace App\Http\Requests;

use App\Models\Wing;
use Illuminate\Foundation\Http\FormRequest;

class IndexWingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', Wing::class);
    }

    public function rules(): array
    {
        return [
            'facility_id' => ['sometimes', 'integer', 'exists:facilities,id'],
        ];
    }
}
