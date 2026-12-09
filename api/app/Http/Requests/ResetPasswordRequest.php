<?php

namespace App\Http\Requests;

use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use Illuminate\Foundation\Http\FormRequest;

class ResetPasswordRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email', 'max:254'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', new StrongPassword, new PlaintextPassword],
        ];
    }
}
