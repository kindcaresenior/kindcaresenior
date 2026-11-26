<?php

namespace App\Http\Requests;

use App\Models\Resident;
use App\Policies\NursingNotePolicy;
use Illuminate\Foundation\Http\FormRequest;

class IndexVitalSignRequest extends FormRequest
{
    public function authorize(): bool
    {
        $resident = $this->route('resident');

        return $resident instanceof Resident && $this->user() !== null
            && app(NursingNotePolicy::class)->view($this->user(), $resident);
    }

    public function rules(): array
    {
        return [
            'from' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'to' => ['sometimes', 'nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }
}
