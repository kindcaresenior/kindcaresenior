<?php

namespace App\Http\Requests;

use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use Illuminate\Foundation\Http\FormRequest;

class AcceptInvitationRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'token' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'confirmed', new StrongPassword, new PlaintextPassword],
        ];
    }
}
