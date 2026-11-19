<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\UserRole;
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
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:20'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in($this->validRoles())],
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
