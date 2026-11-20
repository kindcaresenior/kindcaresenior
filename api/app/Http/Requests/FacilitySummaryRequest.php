<?php

namespace App\Http\Requests;

use App\Models\Facility;
use Illuminate\Foundation\Http\FormRequest;

class FacilitySummaryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Facility::class);
    }

    public function rules(): array
    {
        return [];
    }
}
