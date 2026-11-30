<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Employee;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->route('user')?->id;
        $currentEmail = $this->route('user')?->email;

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', 'unique:users,email'.($userId ? ','.$userId : ''), function (string $attribute, mixed $value, Closure $fail) use ($userId, $currentEmail): void {
                // Only a new email is checked, so an existing duplicate does not
                // block other edits of the user.
                if (is_string($value) && $value !== $currentEmail && Employee::where('email', $value)->where(function ($query) use ($userId) {
                    $query->whereNull('user_id')->orWhere('user_id', '!=', $userId);
                })->exists()) {
                    $fail('An employee with this email already exists.');
                }
            }],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'password' => ['nullable', 'string', 'min:8'],
            'role' => ['sometimes', Rule::in($this->validRoles())],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', 'exists:facilities,id'],
        ];
    }

    private function validRoles(): array
    {
        return UserRole::values();
    }
}
