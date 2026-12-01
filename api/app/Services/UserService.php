<?php

namespace App\Services;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class UserService
{
    /**
     * @return Collection<int, User>
     */
    public function list(User $actor, mixed $facilityId = null): Collection
    {
        return User::query()
            ->where('facility_id', $actor->facilityIdFor($facilityId))
            ->get();
    }

    public function create(User $actor, array $data): User
    {
        return DB::transaction(function () use ($actor, $data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'password' => $data['password'],
                'facility_id' => $actor->facilityIdFor($data['facility_id'] ?? null),
                'status' => $data['status'] ?? 'active',
                'photo_url' => $data['photo_url'] ?? null,
            ]);

            $user->assignRole(UserRole::rolesToAssign($data['role']));

            return $user;
        });
    }

    public function update(User $actor, User $target, array $data): User
    {
        return DB::transaction(function () use ($actor, $target, $data) {
            if (array_key_exists('password', $data) && $data['password'] === null) {
                unset($data['password']);
            }

            if (array_key_exists('facility_id', $data)) {
                $data['facility_id'] = $actor->facilityIdFor($data['facility_id']);
            }

            $target->update($data);
            // The linked employee follows the user's name and email.
            $employeeChanges = array_intersect_key($target->getChanges(), array_flip(['name', 'email']));

            if (($data['status'] ?? null) === Status::Inactive->value) {
                $target->tokens()->delete();
            }

            // The linked employee always follows the user's facility and drops
            // the wing of the old one.
            if ($target->wasChanged('facility_id')) {
                $employee = $target->employee;

                if ($employee !== null) {
                    // Wing first, then the record: same lock order as
                    // updateWings and the resident/employee updates.
                    if ($employee->wing_id !== null) {
                        WingAssignment::lock((int) $employee->wing_id);
                    }
                    $employee = Employee::query()->lockForUpdate()->find($employee->id);
                    $employee?->update(['facility_id' => $target->facility_id, 'wing_id' => null]);
                }
            }

            if ($employeeChanges !== [] && $target->employee !== null) {
                $target->employee->update($employeeChanges);
            }

            if (isset($data['role'])) {
                $target->syncRoles(UserRole::rolesToAssign($data['role']));
            }

            return $target->refresh();
        }, attempts: 3);
    }

    public function delete(User $user): void
    {
        $user->delete();
    }
}
