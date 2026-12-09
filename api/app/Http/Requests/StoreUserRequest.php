<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Employee;
use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email', function (string $attribute, mixed $value, Closure $fail): void {
                if (is_string($value) && Employee::where('email', $value)->exists()) {
                    $fail('An employee with this email already exists.');
                }
            }],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'password' => ['required', 'string', new StrongPassword, new PlaintextPassword],
            'role' => ['required', Rule::in($this->validRoles())],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', Rule::exists('facilities', 'id')->whereNull('closed_at')],
        ];
    }

    private function validRoles(): array
    {
        return UserRole::values();
    }
}
