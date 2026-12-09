<?php

namespace App\Http\Requests;

use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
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
     * current_password is optional when password_must_change is true (first access).
     * The controller/service handles the conditional validation.
     */
    public function rules(): array
    {
        return [
            'current_password' => $this->user()->password_must_change
                ? ['exclude']
                : ['bail', 'required', 'string', 'current_password'],
            'password' => ['required', 'string', 'confirmed', 'different:current_password', new StrongPassword, new PlaintextPassword],
        ];
    }
}
