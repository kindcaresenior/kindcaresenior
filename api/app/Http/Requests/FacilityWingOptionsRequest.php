<?php

namespace App\Http\Requests;

use App\Models\Facility;
use Illuminate\Foundation\Http\FormRequest;

class FacilityWingOptionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Facility::class);
    }

    public function rules(): array
    {
        return ['facility_id' => ['sometimes', 'integer', 'exists:facilities,id']];
    }
}
