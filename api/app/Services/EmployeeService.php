<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class EmployeeService
{
    private const EMPLOYEE_FIELDS = [
        'name',
        'email',
        'cpf',
        'phone',
        'birth_date',
        'admission_date',
        'position_id',
        'status',
        'registry',
        'wing_id',
        'photo_url',
    ];

    public function create(User $actor, array $data): Employee
    {
        return DB::transaction(function () use ($actor, $data) {
            $employee = Employee::create([
                ...Arr::only($data, self::EMPLOYEE_FIELDS),
                'facility_id' => $actor->facility_id,
            ]);

            if (($data['access_enabled'] ?? false) === true) {
                $this->linkUser($employee, $data);
            }

            return $employee->load(['position', 'wing', 'user']);
        });
    }

    public function update(User $actor, Employee $employee, array $data): Employee
    {
        return DB::transaction(function () use ($employee, $data) {
            $employee->update(Arr::only($data, self::EMPLOYEE_FIELDS));

            if (($data['access_enabled'] ?? false) === true) {
                $this->linkUser($employee, $data, $employee->user);
            }

            if ($employee->user) {
                $payload = [];

                if (array_key_exists('name', $data)) {
                    $payload['name'] = $data['name'];
                }

                if (array_key_exists('email', $data)) {
                    $payload['email'] = $data['email'];
                }

                if ($payload !== []) {
                    $employee->user->update($payload);
                }
            }

            return $employee->refresh()->load(['position', 'wing', 'user']);
        });
    }

    public function delete(Employee $employee): void
    {
        $employee->delete();
    }

    private function linkUser(Employee $employee, array $data, ?User $existing = null): void
    {
        if ($existing !== null) {
            if (($data['role'] ?? null) !== null && $data['role'] !== $existing->getRoleNames()->first()) {
                $existing->syncRoles($data['role']);
            }

            if (($data['password'] ?? null) !== null) {
                $existing->update(['password' => $data['password'], 'status' => Status::Active->value]);
            }

            return;
        }

        $user = new User;
        $user->forceFill([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'facility_id' => $employee->facility_id,
            'status' => Status::Active->value,
            'photo_url' => $employee->photo_url,
        ]);
        $user->saveQuietly();
        $user->assignRole($data['role'] ?? 'caregiver');

        $employee->update(['user_id' => $user->id]);
    }
}
