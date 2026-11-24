<?php

namespace App\Http\Requests;

use App\Policies\NursingNotePolicy;
use Illuminate\Foundation\Http\FormRequest;

class NursingNoteDailyOverviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null && app(NursingNotePolicy::class)->viewAny($this->user());
    }

    public function rules(): array
    {
        return [];
    }
}
