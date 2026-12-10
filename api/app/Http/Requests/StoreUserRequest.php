<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Employee;
use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use App\Services\UserInvitationService;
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
            // With an e-mail invitation the person creates the password (TASK-781c).
            'send_invitation' => ['sometimes', 'boolean', function (string $attribute, mixed $value, Closure $fail): void {
                if (! $this->boolean('send_invitation')) {
                    return;
                }
                if (! UserInvitationService::enabled()) {
                    $fail(UserInvitationService::DISABLED_MESSAGE);
                } elseif ($this->input('status', Status::Active->value) !== Status::Active->value) {
                    $fail('Only an active user can be invited.');
                }
            }],
            'password' => $this->boolean('send_invitation')
                ? ['prohibited']
                : ['required', 'string', new StrongPassword, new PlaintextPassword],
            'role' => ['required', Rule::in($this->validRoles())],
            'status' => ['sometimes', 'in:'.implode(',', Status::values())],
            'photo_url' => ['sometimes', 'nullable', 'string', 'max:255'],
            'facility_id' => ['sometimes', 'integer', Rule::exists('facilities', 'id')->whereNull('closed_at')],
        ];
    }

    public function messages(): array
    {
        return [
            'password.prohibited' => 'The password is not accepted with an e-mail invitation.',
        ];
    }

    private function validRoles(): array
    {
        return UserRole::values();
    }
}
