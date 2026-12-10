<?php

namespace App\Services;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Employee;
use App\Models\User;
use App\Rules\PlaintextPassword;
use App\Rules\StrongPassword;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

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

    public function __construct(
        private readonly SessionService $sessions,
        private readonly UserInvitationService $invitations,
    ) {}

    /**
     * @param  array{facility_id?: mixed, search?: ?string, status?: ?string, position_id?: ?int}  $filters
     */
    public function list(User $actor, array $filters = []): LengthAwarePaginator
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $escaped = addcslashes($search, '%_\\');
        // Only a search made of CPF characters is compared with the CPF
        // without its mask: digits taken from a name or an email would match
        // almost every record.
        $digits = preg_match('/^[\d.\-\s]+$/', $search) ? preg_replace('/\D/', '', $search) : '';

        return Employee::query()
            ->where('facility_id', $actor->facilityIdFor($filters['facility_id'] ?? null))
            ->when($search !== '', function ($query) use ($escaped, $digits) {
                $query->where(function ($query) use ($escaped, $digits) {
                    $query->where('name', 'like', "%{$escaped}%")
                        ->orWhere('email', 'like', "%{$escaped}%")
                        ->orWhere('cpf', 'like', "%{$escaped}%");
                    // CPF may be typed with or without the mask.
                    if ($digits !== '') {
                        $query->orWhereRaw("REPLACE(REPLACE(cpf, '.', ''), '-', '') like ?", ["%{$digits}%"]);
                    }
                });
            })
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['position_id'] ?? null, fn ($query, $positionId) => $query->where('position_id', $positionId))
            ->with(['position', 'wing', 'user'])
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(20);
    }

    public function create(User $actor, array $data): Employee
    {
        return DB::transaction(function () use ($actor, $data) {
            if (array_key_exists('access_enabled', $data)) {
                $data['access_enabled'] = filter_var($data['access_enabled'], FILTER_VALIDATE_BOOLEAN);
            }
            $facilityId = $actor->facilityIdFor($data['facility_id'] ?? null);
            FacilityService::lockForAssignment($facilityId);
            $candidate = $this->candidate($actor, $data, $data['email'], $facilityId, $data['status']);
            $this->validateInvitation($data, createsUser: $candidate === null
                && $data['status'] === Status::Active->value
                && ($data['access_enabled'] ?? false) === true);
            if ($candidate === null) {
                Validator::make($data, ['password' => ['nullable', 'string', new StrongPassword, new PlaintextPassword]])->validate();
                if ($data['status'] === Status::Active->value && ($data['access_enabled'] ?? false) === true) {
                    Validator::make($data, ['role' => ['required']])->validate();
                }
            }
            if (isset($data['wing_id'])) {
                WingAssignment::validate(WingAssignment::lock((int) $data['wing_id']), $facilityId, requiresActive: true);
            }
            $employee = Employee::create([
                ...Arr::only($data, self::EMPLOYEE_FIELDS),
                'facility_id' => $facilityId,
            ]);

            if ($candidate !== null) {
                $this->attachCandidate($employee, $candidate, $data);
            } elseif ($employee->status === Status::Active && ($data['access_enabled'] ?? false) === true) {
                $this->requirePassword($data);
                $this->linkUser($actor, $employee, $data);
            }

            return $employee->load(['position', 'wing', 'user']);
        }, attempts: 3);
    }

    public function update(User $actor, Employee $employee, array $data): Employee
    {
        return DB::transaction(function () use ($actor, $employee, $data) {
            if (array_key_exists('access_enabled', $data)) {
                $data['access_enabled'] = filter_var($data['access_enabled'], FILTER_VALIDATE_BOOLEAN);
            }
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

            if (isset($data['link_user_id'])) {
                abort_unless($actor->hasRole('admin'), 403);
            }

            if ($employee->user_id !== null) {
                $employee->setRelation('user', User::query()->lockForUpdate()->find($employee->user_id));
            }

            $email = $data['email'] ?? $employee->email;
            $facilityId = array_key_exists('facility_id', $data) ? $actor->facilityIdFor($data['facility_id']) : $employee->facility_id;
            $candidate = null;
            if ($employee->user_id === null) {
                $candidate = $this->candidate($actor, $data, $email, $facilityId, $data['status'] ?? $employee->status->value);
            } elseif (isset($data['link_user_id'])) {
                throw ValidationException::withMessages(['email' => 'The selected user does not match this email.']);
            } elseif (array_key_exists('email', $data) && User::withTrashed()->where('email', $email)->whereKeyNot($employee->user_id)->exists()) {
                throw ValidationException::withMessages(['email' => 'A user with this email already exists.']);
            }

            $this->validateInvitation($data, createsUser: $candidate === null
                && $employee->user_id === null
                && ($data['status'] ?? $employee->status->value) === Status::Active->value
                && ($data['access_enabled'] ?? false) === true);

            if ($candidate === null) {
                Validator::make($data, ['password' => ['nullable', 'string', new StrongPassword, new PlaintextPassword]])->validate();
                if (($data['status'] ?? $employee->status->value) === Status::Active->value && ($data['access_enabled'] ?? false) === true && $employee->user_id === null) {
                    Validator::make($data, ['role' => ['required']])->validate();
                }
            }

            $fields = Arr::only($data, self::EMPLOYEE_FIELDS);
            if (array_key_exists('facility_id', $data)) {
                $fields['facility_id'] = $facilityId;
            }

            // Moving or reactivating: the facility must be open until saved.
            $reactivating = ($data['status'] ?? $employee->status->value) === Status::Active->value && $employee->status !== Status::Active;
            if ($facilityId !== $employee->facility_id || $reactivating) {
                FacilityService::lockForAssignment($facilityId);
            }

            $employee->update($fields);
            $facilityChanged = $employee->wasChanged('facility_id');

            if ($candidate !== null) {
                $this->attachCandidate($employee, $candidate, $data);
                $employee->setRelation('user', $candidate);
            } elseif ($employee->status === Status::Inactive) {
                $this->deactivateUser($employee);
            } elseif (array_key_exists('access_enabled', $data)) {
                if ($data['access_enabled'] === true) {
                    if ($employee->user === null) {
                        $this->requirePassword($data);
                    }
                    $this->linkUser($actor, $employee, $data, $employee->user);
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

    private function linkUser(User $actor, Employee $employee, array $data, ?User $existing = null): void
    {
        if ($existing !== null) {
            $updates = ['status' => Status::Active->value];

            if (($data['role'] ?? null) !== null && $data['role'] !== $existing->orderedRoleNames()->first()) {
                $existing->syncRoles(UserRole::rolesToAssign($data['role']));
            }

            if (($data['password'] ?? null) !== null) {
                $updates['password'] = $data['password'];
                $updates += $actor->is($existing)
                    ? User::completedPasswordAttributes()
                    : User::temporaryPasswordAttributes();
            }

            $existing->update($updates);

            if (isset($updates['password'])) {
                $this->sessions->endAfterPasswordChange($actor, $existing);
            }

            return;
        }

        $invite = $this->wantsInvitation($data);
        $user = new User;
        $user->forceFill([
            'name' => $employee->name,
            'email' => $employee->email,
            'facility_id' => $employee->facility_id,
            'status' => Status::Active->value,
            'photo_url' => $employee->photo_url,
            // Invited: a password nobody knows and nothing to change; the
            // person creates the first one from the e-mail (TASK-781c).
            ...($invite
                ? ['password' => UserInvitationService::unknownPassword()]
                : ['password' => $data['password'], ...User::temporaryPasswordAttributes()]),
        ]);
        $user->saveQuietly();
        $user->assignRole(UserRole::rolesToAssign($data['role'] ?? 'caregiver'));

        $employee->update(['user_id' => $user->id]);

        if ($invite) {
            $this->invitations->issue($actor, $user);
        }
    }

    private function deactivateUser(Employee $employee): void
    {
        if ($employee->user !== null) {
            $employee->user->update(['status' => Status::Inactive->value]);
            $employee->user->tokens()->delete();
        }
    }

    private function candidate(User $actor, array $data, string $email, ?int $facilityId, string $status): ?User
    {
        if (isset($data['link_user_id'])) {
            abort_unless($actor->hasRole('admin'), 403);
        }
        $user = User::withTrashed()->where('email', $email)->first();
        if ($user === null) {
            if (isset($data['link_user_id'])) {
                throw ValidationException::withMessages(['email' => 'The selected user does not match this email.']);
            }

            return null;
        }
        abort_unless($actor->hasRole('admin'), 403);
        if ($user->is($actor)) {
            throw ValidationException::withMessages(['email' => 'You cannot link your own user. Ask another administrator.']);
        }
        if ($user->trashed()) {
            throw ValidationException::withMessages(['email' => 'This email belongs to a deleted user.']);
        }
        if ($user->facility_id !== $facilityId) {
            throw ValidationException::withMessages(['email' => 'This email belongs to a user from another facility.']);
        }
        if (Employee::withTrashed()->where('user_id', $user->id)->exists()) {
            throw ValidationException::withMessages(['email' => 'This email is already linked to another employee.']);
        }
        if ($status === Status::Inactive->value && $user->status === Status::Active) {
            throw ValidationException::withMessages(['status' => 'An inactive employee cannot be linked to an active user.']);
        }
        if (! isset($data['link_user_id'])) {
            throw new HttpResponseException(response()->json([
                'message' => 'A user with this email already exists.',
                'user' => ['id' => $user->id, 'name' => $user->name, 'roles' => $user->orderedRoleNames(), 'status' => $user->status->value],
            ], 409));
        }
        if ((int) $data['link_user_id'] !== $user->id) {
            throw ValidationException::withMessages(['email' => 'The selected user does not match this email.']);
        }
        if (empty($data['role'])) {
            throw ValidationException::withMessages(['role' => 'The role field is required.']);
        }

        return $user;
    }

    private function attachCandidate(Employee $employee, User $user, array $data): void
    {
        if ($user->orderedRoleNames()->first() !== $data['role']) {
            $user->syncRoles(UserRole::rolesToAssign($data['role']));
        }
        $user->update(['name' => $employee->name]);
        $employee->update(['user_id' => $user->id]);
    }

    private function wantsInvitation(array $data): bool
    {
        return filter_var($data['send_invitation'] ?? false, FILTER_VALIDATE_BOOLEAN);
    }

    /**
     * An invitation is only sent with a new access. Refusing the other cases
     * keeps the screen from promising an e-mail that is never sent.
     */
    private function validateInvitation(array $data, bool $createsUser): void
    {
        if (! $this->wantsInvitation($data)) {
            return;
        }

        $error = match (true) {
            ! $createsUser => ['send_invitation' => 'An invitation is only sent when a new access is created.'],
            ! UserInvitationService::enabled() => ['send_invitation' => UserInvitationService::DISABLED_MESSAGE],
            filled($data['password'] ?? null) => ['password' => 'The password is not accepted with an e-mail invitation.'],
            default => null,
        };

        if ($error !== null) {
            throw ValidationException::withMessages($error);
        }
    }

    private function requirePassword(array $data): void
    {
        if ($this->wantsInvitation($data)) {
            return;
        }

        Validator::make($data, ['password' => ['required', 'string', new StrongPassword, new PlaintextPassword]])->validate();
    }
}
