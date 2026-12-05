<?php

namespace App\Http\Requests;

use App\Rules\PlaintextPassword;
use Illuminate\Foundation\Http\FormRequest;

class UpdateOwnPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Keep these field names: TrimStrings skips them, so the stored password is
     * exactly what the login will receive.
     */
    public function rules(): array
    {
        return [
            'current_password' => ['bail', 'required', 'string', 'current_password'],
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:current_password', new PlaintextPassword],
        ];
    }
}
