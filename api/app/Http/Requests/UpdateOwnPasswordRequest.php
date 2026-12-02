<?php

namespace App\Http\Requests;

use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Hash;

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
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:current_password', function (string $attribute, mixed $value, Closure $fail): void {
                // The `hashed` cast stores a hash as is (or throws), so this text would never work at login.
                if (is_string($value) && Hash::isHashed($value)) {
                    $fail('The password must not be a password hash.');
                }
            }],
        ];
    }
}
