<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AcceptTermsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'revision' => ['required', 'date_format:Y-m-d'],
            'locale' => ['required', 'string', Rule::in(array_keys(config('legal.terms.content_hashes')))],
            'content_hash' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
        ];
    }
}
