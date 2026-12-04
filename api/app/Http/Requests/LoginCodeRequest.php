<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginCodeRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'challenge' => ['required', 'string', 'max:1000'],
            // No format rule: a malformed code is refused like any wrong one.
            'code' => [$this->isMethod('delete') || $this->routeIs('login.code.resend') ? 'exclude' : 'required', 'string', 'max:20'],
        ];
    }
}
