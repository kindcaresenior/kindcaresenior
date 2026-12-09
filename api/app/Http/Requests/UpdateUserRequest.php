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
        $linkedEmployeeId = $this->route('user')?->employee?->id;

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', 'unique:users,email'.($userId ? ','.$userId : ''), function (string $attribute, mixed $value, Closure $fail) use ($currentEmail, $linkedEmployeeId): void {
                // Only a new email is checked, so an existing duplicate does not
                // block other edits of the user.
                if (! is_string($value) || $value === $currentEmail) {
                    return;
                }
                // The new email is also written to the linked employee, so every
                // other employee, deleted ones included, still holds its email
                // through the unique index. Without a linked employee only the
                // employees that are not deleted count.
                $taken = $linkedEmployeeId !== null
                    ? Employee::withTrashed()->where('email', $value)->whereKeyNot($linkedEmployeeId)->exists()
                    : Employee::where('email', $value)->exists();
                if ($taken) {
                    $fail('An employee with this email already exists.');
                }
            }],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'password' => ['nullable', 'string', new StrongPassword, new PlaintextPassword],
            'role' => ['sometimes', Rule::in($this->validRoles())],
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
