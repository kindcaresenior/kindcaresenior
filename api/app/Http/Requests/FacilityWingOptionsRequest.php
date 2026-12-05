<?php

namespace App\Http\Requests;

use App\Models\Facility;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FacilityWingOptionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Facility::class);
    }

    public function rules(): array
    {
        return ['facility_id' => ['sometimes', 'integer', Rule::exists('facilities', 'id')->whereNull('closed_at')]];
    }
}
