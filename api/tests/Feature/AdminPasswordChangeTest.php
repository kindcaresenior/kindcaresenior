<?php

use App\Http\Requests\UpdateEmployeeRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Models\Employee;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Testing\TestResponse;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->admin = User::factory()->withRole('admin')->create();
    $this->adminToken = $this->admin->createToken('admin')->plainTextToken;
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->admin->facility_id]);
    $this->employee = Employee::factory()->create([
        'facility_id' => $this->admin->facility_id, 'user_id' => $this->user->id,
        'email' => $this->user->email, 'status' => 'active',
    ]);
});

dataset('screens', ['users', 'employees']);

/** Saves the form of one of the two screens for a user with a linked employee. */
function saveAccount(string $screen, User $user, array $data, ?string $token = null): TestResponse
{
    auth()->forgetGuards();
    $url = $screen === 'users' ? "/api/users/{$user->id}" : "/api/employees/{$user->employee->id}";
    $access = $screen === 'users' ? [] : ['access_enabled' => true];

    return test()->withToken($token ?? test()->adminToken)->putJson($url, [...$access, ...$data]);
}

function accountStatus(string $token): int
{
    auth()->forgetGuards();

    return test()->withToken($token)->getJson('/api/me')->status();
}

it('ends every session of the person and nobody else\'s', function (string $screen) {
    $tokens = [$this->user->createToken('web')->plainTextToken, $this->user->createToken('phone')->plainTextToken];
    $bystander = User::factory()->withRole('caregiver')->create()->createToken('web')->plainTextToken;

    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD])->assertOk();

    expect($this->user->tokens()->count())->toBe(0)
        ->and($this->user->fresh()->password_must_change)->toBeTrue()
        ->and($this->user->fresh()->temporary_password_expires_at)->not->toBeNull()
        ->and(array_map(accountStatus(...), $tokens))->toBe([401, 401])
        ->and(accountStatus($bystander))->toBe(200)
        ->and(accountStatus($this->adminToken))->toBe(200);

    auth()->forgetGuards();
    auth()->shouldUse('web');
    $this->withoutToken()->postJson('/api/login', ['email' => $this->user->email, 'password' => STRONG_PASSWORD])
        ->assertOk()->assertJsonStructure(['token']);
})->with('screens');

it('ends the sessions even when the password sent is the current one', function (string $screen) {
    $this->user->createToken('web');

    // First change to a strong password, then try to change to the same
    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD])->assertOk();
    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD])->assertOk();

    expect($this->user->tokens()->count())->toBe(0);
})->with('screens');

it('keeps only the session that made the change on the own account', function (string $screen) {
    Employee::factory()->create([
        'facility_id' => $this->admin->facility_id, 'user_id' => $this->admin->id,
        'email' => $this->admin->email, 'status' => 'active',
    ]);
    $other = $this->admin->createToken('phone')->plainTextToken;

    saveAccount($screen, $this->admin, ['password' => STRONG_PASSWORD])->assertOk();

    expect(accountStatus($this->adminToken))->toBe(200)
        ->and(accountStatus($other))->toBe(401)
        ->and(Hash::check(STRONG_PASSWORD, $this->admin->fresh()->password))->toBeTrue()
        ->and($this->admin->fresh()->password_must_change)->toBeFalse()
        ->and($this->admin->fresh()->password_changed_at)->not->toBeNull();
})->with('screens');

it('invalidates a pending reset link, also when the email changes in the same save', function (string $screen, ?string $email) {
    $previous = $this->user->replicate();
    $link = Password::broker()->createToken($this->user);

    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD, ...($email ? ['email' => $email] : [])])->assertOk();

    expect(Password::broker()->tokenExists($previous, $link))->toBeFalse()
        ->and($this->user->fresh()->email)->toBe($email ?? $previous->email);
})->with('screens')->with(['same email' => [null], 'new email' => ['new@example.com']]);

it('invalidates an older link when the email goes back to the address that received it', function (string $screen) {
    $original = $this->user->email;
    $link = Password::broker()->createToken($this->user);
    saveAccount($screen, $this->user, ['email' => 'new@example.com'])->assertOk();

    saveAccount($screen, $this->user, ['email' => $original, 'password' => STRONG_PASSWORD])->assertOk();

    expect($this->user->fresh()->email)->toBe($original)
        ->and(Password::broker()->tokenExists($this->user->fresh(), $link))->toBeFalse();
})->with('screens');

it('does not revive the link of a previous address after a password change made at another one', function (string $screen) {
    $original = $this->user->email;
    $link = Password::broker()->createToken($this->user);

    saveAccount($screen, $this->user, ['email' => 'new@example.com'])->assertOk();
    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD])->assertOk();
    saveAccount($screen, $this->user, ['email' => $original])->assertOk();

    auth()->forgetGuards();
    $this->withoutToken()->postJson('/api/reset-password', [
        'email' => $original, 'token' => $link, 'password' => STRONG_PASSWORD, 'password_confirmation' => STRONG_PASSWORD,
    ])->assertUnprocessable()->assertJsonValidationErrors('token');
    expect(Hash::check(STRONG_PASSWORD, $this->user->fresh()->password))->toBeTrue();
})->with('screens');

it('invalidates the link of an address saved by another request after the account was loaded', function (string $screen, bool $sendsOldEmail) {
    $old = $this->user->email;
    $link = null;
    // Runs after the form request is validated and before the controller.
    $this->app->afterResolving($screen === 'users' ? UpdateUserRequest::class : UpdateEmployeeRequest::class, function () use (&$link) {
        $current = User::findOrFail($this->user->id);
        $current->update(['email' => 'current@example.com']);
        $current->employee->update(['email' => 'current@example.com']);
        $link = Password::broker()->createToken($current);
    });

    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD, ...($sendsOldEmail ? ['email' => $old] : [])])->assertOk();

    $atCurrent = (new User)->forceFill(['email' => 'current@example.com']);
    expect($link)->not->toBeNull()
        ->and(Password::broker()->tokenExists($atCurrent, $link))->toBeFalse()
        ->and($this->user->fresh()->email)->toBe($sendsOldEmail ? $old : 'current@example.com');
})->with('screens')->with(['password only' => [false], 'form with the old email' => [true]]);

it('keeps the sessions and the link when no password is sent', function (string $screen, array $data) {
    $token = $this->user->createToken('web')->plainTextToken;
    $link = Password::broker()->createToken($this->user);

    saveAccount($screen, $this->user, ['name' => 'New Name', 'role' => 'nurse', ...$data])->assertOk();

    expect(accountStatus($token))->toBe(200)
        ->and(Password::broker()->tokenExists($this->user, $link))->toBeTrue()
        ->and(Hash::check('password', $this->user->fresh()->password))->toBeTrue();
})->with('screens')->with(['absent' => [[]], 'null' => [['password' => null]], 'empty' => [['password' => '']]]);

it('keeps the sessions when linking an existing user to an employee', function () {
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->admin->facility_id]);
    $token = $user->createToken('web')->plainTextToken;
    $employee = Employee::factory()->create(['facility_id' => $this->admin->facility_id, 'user_id' => null, 'status' => 'active']);

    $this->withToken($this->adminToken)->putJson("/api/employees/{$employee->id}", [
        'email' => $user->email, 'link_user_id' => $user->id, 'role' => 'nurse',
        'access_enabled' => true, 'password' => 'new-password',
    ])->assertOk();

    expect(accountStatus($token))->toBe(200)
        ->and(Hash::check('password', $user->fresh()->password))->toBeTrue();
});

it('changes neither the password nor the sessions when the save fails', function (string $screen) {
    $token = $this->user->createToken('web')->plainTextToken;
    $link = Password::broker()->createToken($this->user);
    Exceptions::fake();
    // Both screens write the name to the other record after the password.
    $fail = function ($model) {
        throw_if($model->isDirty('name'), new RuntimeException('Save failed.'));
    };
    $screen === 'users' ? Employee::updating($fail) : User::updating($fail);

    saveAccount($screen, $this->user, ['name' => 'New Name', 'password' => STRONG_PASSWORD])->assertServerError();

    expect(Hash::check('password', $this->user->fresh()->password))->toBeTrue()
        ->and(Password::broker()->tokenExists($this->user, $link))->toBeTrue()
        ->and(accountStatus($token))->toBe(200);
})->with('screens');

it('forbids everyone but the administrator, without ending sessions', function (string $screen, string $role) {
    $token = $this->user->createToken('web')->plainTextToken;
    $actor = User::factory()->withRole($role)->create(['facility_id' => $this->admin->facility_id]);

    saveAccount($screen, $this->user, ['password' => STRONG_PASSWORD], $actor->createToken('web')->plainTextToken)->assertForbidden();

    expect(accountStatus($token))->toBe(200)
        ->and(Hash::check('password', $this->user->fresh()->password))->toBeTrue();
})->with('screens')->with(['nurse', 'head_nurse', 'caregiver']);
