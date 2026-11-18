<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class UserService
{
    public function create(User $actor, array $data): User
    {
        return DB::transaction(function () use ($actor, $data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'password' => $data['password'],
                'facility_id' => $actor->facility_id,
                'status' => $data['status'] ?? 'active',
                'photo_url' => $data['photo_url'] ?? null,
            ]);

            $user->assignRole(UserRole::rolesToAssign($data['role']));

            return $user;
        });
    }

    public function update(User $target, array $data): User
    {
        return DB::transaction(function () use ($target, $data) {
            if (array_key_exists('password', $data) && $data['password'] === null) {
                unset($data['password']);
            }

            $target->update($data);

            if (isset($data['role'])) {
                $target->syncRoles(UserRole::rolesToAssign($data['role']));
            }

            return $target->refresh();
        });
    }

    public function delete(User $user): void
    {
        $user->delete();
    }
}
