<?php

namespace App\Services;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Exceptions\TemporaryPasswordExpired;
use App\Models\Employee;
use App\Models\User;
use App\Support\SessionLifetime;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class UserService
{
    public function __construct(
        private readonly SessionService $sessions,
        private readonly UserInvitationService $invitations,
    ) {}

    /**
     * @return Collection<int, User>
     */
    public function list(User $actor, mixed $facilityId = null): Collection
    {
        return User::query()
            ->where('facility_id', $actor->facilityIdFor($facilityId))
            ->with('latestInvitation')
            ->get();
    }

    public function create(User $actor, array $data): User
    {
        return DB::transaction(function () use ($actor, $data) {
            $facilityId = $actor->facilityIdFor($data['facility_id'] ?? null);
            FacilityService::lockForAssignment($facilityId);
            $invite = (bool) ($data['send_invitation'] ?? false);

            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'facility_id' => $facilityId,
                'status' => $data['status'] ?? 'active',
                'photo_url' => $data['photo_url'] ?? null,
                // Invited: a password nobody knows and nothing to change; the
                // person creates the first one from the e-mail (TASK-781c).
                ...($invite
                    ? ['password' => UserInvitationService::unknownPassword()]
                    : ['password' => $data['password'], ...User::temporaryPasswordAttributes()]),
            ]);

            $user->assignRole(UserRole::rolesToAssign($data['role']));

            if ($invite) {
                $this->invitations->issue($actor, $user);
            }

            return $user;
        });
    }

    public function update(User $actor, User $target, array $data): User
    {
        return DB::transaction(function () use ($actor, $target, $data) {
            // Another request may have changed the account after it was loaded.
            $target = User::query()->lockForUpdate()->findOrFail($target->id);

            if (array_key_exists('password', $data) && $data['password'] === null) {
                unset($data['password']);
            }

            if (array_key_exists('facility_id', $data)) {
                $data['facility_id'] = $actor->facilityIdFor($data['facility_id']);
            }

            $facilityId = array_key_exists('facility_id', $data) ? $data['facility_id'] : $target->facility_id;
            $active = ($data['status'] ?? $target->status->value) === Status::Active->value;
            $moving = $facilityId !== $target->facility_id;
            // Moving (the linked employee moves too) or reactivating: the
            // facility must be open until saved.
            if ($moving || ($active && $target->status !== Status::Active)) {
                FacilityService::lockForAssignment($facilityId);
            }

            if (isset($data['password'])) {
                $data += $actor->is($target)
                    ? User::completedPasswordAttributes()
                    : User::temporaryPasswordAttributes();
            }

            $target->update($data);
            // The linked employee follows the user's name and email.
            $employeeChanges = array_intersect_key($target->getChanges(), array_flip(['name', 'email']));

            if (isset($data['password'])) {
                $this->sessions->endAfterPasswordChange($actor, $target);
            }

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

    /** Check the credential and the session on the locked account before writing. */
    public function changeOwnPassword(User $user, ?string $currentPassword, string $password): void
    {
        $changed = DB::transaction(function () use ($user, $currentPassword, $password): bool {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);

            if ($locked->password_must_change) {
                $current = $user->currentAccessToken();
                $token = $current instanceof PersonalAccessToken
                    ? $locked->tokens()->lockForUpdate()->find($current->getKey())
                    : null;
                abort_if($locked->status !== Status::Active || ! $token || SessionLifetime::hasExpired($token), 401);

                if ($locked->temporaryPasswordExpired()) {
                    $locked->tokens()->delete();

                    return false;
                }
            } elseif ($currentPassword === null) {
                throw ValidationException::withMessages(['current_password' => 'The current password field is required.']);
            } elseif (! Hash::check($currentPassword, $locked->password)) {
                throw ValidationException::withMessages(['current_password' => 'The password is incorrect.']);
            }

            if (Hash::check($password, $locked->password)) {
                throw ValidationException::withMessages([
                    'password' => $locked->password_must_change
                        ? 'The new password must be different from the temporary password.'
                        : 'The password field and current password must be different.',
                ]);
            }

            $locked->update(['password' => $password, ...User::completedPasswordAttributes()]);
            $this->sessions->endAfterPasswordChange($user, $locked);

            return true;
        });

        if (! $changed) {
            throw new TemporaryPasswordExpired(403);
        }
    }

    public function delete(User $user): void
    {
        // The open invitation is revoked with the deletion (User model).
        DB::transaction(fn () => $user->delete());
    }
}
