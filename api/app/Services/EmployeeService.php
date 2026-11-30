<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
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

    public function list(User $actor, mixed $facilityId = null): LengthAwarePaginator
    {
        return Employee::query()
            ->where('facility_id', $actor->facilityIdFor($facilityId))
            ->with(['position', 'wing', 'user'])
            ->latest('name')
            ->paginate(20);
    }

    public function create(User $actor, array $data): Employee
    {
        return DB::transaction(function () use ($actor, $data) {
            $facilityId = $actor->facilityIdFor($data['facility_id'] ?? null);
            if (isset($data['wing_id'])) {
                WingAssignment::validate(WingAssignment::lock((int) $data['wing_id']), $facilityId, requiresActive: true);
            }
            $employee = Employee::create([
                ...Arr::only($data, self::EMPLOYEE_FIELDS),
                'facility_id' => $facilityId,
            ]);

            if ($employee->status === Status::Active && ($data['access_enabled'] ?? false) === true) {
                $this->linkUser($employee, $data);
            }

            return $employee->load(['position', 'wing', 'user']);
        }, attempts: 3);
    }

    public function update(User $actor, Employee $employee, array $data): Employee
    {
        return DB::transaction(function () use ($actor, $employee, $data) {
            // Only the payload can change the facility; without it the wing
            // rules judge the facility the reloaded record is in.
            $requestedFacilityId = array_key_exists('facility_id', $data)
                ? $actor->facilityIdFor($data['facility_id'])
                : null;

            [$employee, $data] = WingAssignment::lockForUpdate(
                $employee,
                $data,
                $requestedFacilityId,
                fn (Employee $reloaded) => abort_if($actor->cannot('update', $reloaded), 403),
            );

            $fields = Arr::only($data, self::EMPLOYEE_FIELDS);
            if (array_key_exists('facility_id', $data)) {
                $fields['facility_id'] = $actor->facilityIdFor($data['facility_id']);
            }

            $employee->update($fields);
            $facilityChanged = $employee->wasChanged('facility_id');

            if ($employee->status === Status::Inactive) {
                $this->deactivateUser($employee);
            } elseif (array_key_exists('access_enabled', $data)) {
                if ($data['access_enabled'] === true) {
                    $this->linkUser($employee, $data, $employee->user);
                } else {
                    $this->deactivateUser($employee);
                }
            }

            if ($employee->user) {
                $payload = [];

                if (array_key_exists('name', $data)) {
                    $payload['name'] = $data['name'];
                }

                if (array_key_exists('email', $data)) {
                    $payload['email'] = $data['email'];
                }

                // The linked user always follows the employee's facility.
                if ($facilityChanged) {
                    $payload['facility_id'] = $employee->facility_id;
                }

                if ($payload !== []) {
                    $employee->user->update($payload);
                }
            }

            return $employee->refresh()->load(['position', 'wing', 'user']);
        }, attempts: 3);
    }

    public function delete(Employee $employee): void
    {
        DB::transaction(function () use ($employee) {
            $this->deactivateUser($employee);
            $employee->delete();
        });
    }

    private function linkUser(Employee $employee, array $data, ?User $existing = null): void
    {
        if ($existing !== null) {
            $updates = ['status' => Status::Active->value];

            if (($data['role'] ?? null) !== null && $data['role'] !== $existing->getRoleNames()->first()) {
                $existing->syncRoles($data['role']);
            }

            if (($data['password'] ?? null) !== null) {
                $updates['password'] = $data['password'];
            }

            $existing->update($updates);

            return;
        }

        $user = new User;
        $user->forceFill([
            'name' => $employee->name,
            'email' => $employee->email,
            'password' => $data['password'],
            'facility_id' => $employee->facility_id,
            'status' => Status::Active->value,
            'photo_url' => $employee->photo_url,
        ]);
        $user->saveQuietly();
        $user->assignRole($data['role'] ?? 'caregiver');

        $employee->update(['user_id' => $user->id]);
    }

    private function deactivateUser(Employee $employee): void
    {
        if ($employee->user !== null) {
            $employee->user->update(['status' => Status::Inactive->value]);
            $employee->user->tokens()->delete();
        }
    }
}
