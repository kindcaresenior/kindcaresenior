<?php

namespace App\Http\Requests;

use App\Models\Wing;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexWingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('viewAny', Wing::class);
    }

    public function rules(): array
    {
        return [
            // A closed facility receives no wing assignment, so its wings are
            // not offered as options (TASK-765).
            'facility_id' => ['sometimes', 'integer', Rule::exists('facilities', 'id')->whereNull('closed_at')],
        ];
    }
}
