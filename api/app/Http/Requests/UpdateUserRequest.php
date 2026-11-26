<?php

namespace App\Http\Requests;

use App\Enums\Status;
use App\Enums\UserRole;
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

        return [
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', 'unique:users,email'.($userId ? ','.$userId : '')],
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
