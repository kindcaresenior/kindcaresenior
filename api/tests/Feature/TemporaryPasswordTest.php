<?php

use App\Http\Requests\UpdateOwnPasswordRequest;
use App\Models\User;
use App\Rules\StrongPassword;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

it('applies the password policy without composition rules', function (string $password, ?string $error) {
    $validator = Validator::make(['password' => $password], ['password' => [new StrongPassword]]);
    expect($validator->errors()->first('password'))->toBe($error ?? '');
})->with([
    'plain passphrase' => ['plantão junto ao jardim', null],
    'eight characters' => ['axolotes', null],
    'sixty-four characters' => [str_repeat('x', 64), null],
    'seven characters' => ['axolote', 'The password must be at least 8 characters.'],
    'sixty-five characters' => [str_repeat('x', 65), 'The password must not exceed 64 characters.'],
    'more than seventy-two bytes' => [str_repeat('á', 37), 'The password must not exceed 72 bytes.'],
    'normalized blocklist entry' => [' Password123 ', 'This password is too common. Choose a memorable passphrase.'],
]);

it('returns the action at login and me and keeps other routes blocked until the password is changed', function (bool $loginCodeEnabled) {
    config(['auth.login_code_enabled' => $loginCodeEnabled]);
    $provisional = 'credencial de plantão no jardim';
    $user = User::factory()->withRole('caregiver')->mustChangePassword()->create(['password' => $provisional]);

    $login = $this->postJson('/api/login', ['email' => $user->email, 'password' => $provisional])
        ->assertOk()->assertJsonPath('user.pending_actions', ['password_change']);
    $token = $login->json('token');

    auth()->forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('data.pending_actions', ['password_change']);
    $this->getJson('/api/residents')->assertForbidden()->assertJsonPath('code', 'password_change_required');
    $this->putJson('/api/me/password', ['password' => $provisional, 'password_confirmation' => $provisional])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['password' => 'The new password must be different from the temporary password.']);

    $this->putJson('/api/me/password', [
        'password' => 'passagem de turno no jardim',
        'password_confirmation' => 'passagem de turno no jardim',
    ])->assertOk();

    expect($user->fresh()->password_must_change)->toBeFalse()
        ->and($user->fresh()->temporary_password_expires_at)->toBeNull()
        ->and($user->fresh()->password_changed_at)->not->toBeNull();
    auth()->forgetGuards();
    $this->getJson('/api/me')->assertOk()->assertJsonPath('data.pending_actions', []);
})->with([false, true]);

it('refuses expired temporary credentials without opening a session', function (bool $loginCodeEnabled) {
    config(['auth.login_code_enabled' => $loginCodeEnabled]);
    $user = User::factory()->withRole('nurse')->mustChangePassword()->create(['temporary_password_expires_at' => now()->subMinute()]);

    $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
        ->assertUnprocessable()->assertJsonPath('code', 'temporary_password_expired');
    expect($user->tokens()->count())->toBe(0);
})->with([false, true]);

it('ends the pending session when the deadline passes with first access open', function () {
    $user = User::factory()->withRole('nurse')->mustChangePassword()->create(['temporary_password_expires_at' => now()->addMinute()]);
    $token = $user->createToken('web')->plainTextToken;
    $this->travel(2)->minutes();

    $this->withToken($token)->putJson('/api/me/password', [
        'password' => 'passagem de turno no jardim',
        'password_confirmation' => 'passagem de turno no jardim',
    ])->assertForbidden()->assertJsonPath('code', 'temporary_password_expired');
    expect($user->tokens()->count())->toBe(0)->and($user->fresh()->password_must_change)->toBeTrue();
});

it('preserves the newer administrative password when the pending session was revoked before the write', function () {
    $user = User::factory()->withRole('nurse')->mustChangePassword()->create();
    $token = $user->createToken('web')->plainTextToken;

    $this->app->afterResolving(UpdateOwnPasswordRequest::class, static function () use ($user) {
        $user->update(['password' => 'senha administrativa nova', ...User::temporaryPasswordAttributes()]);
        $user->tokens()->delete();
    });

    $this->withToken($token)->putJson('/api/me/password', [
        'password' => 'passagem de turno no jardim',
        'password_confirmation' => 'passagem de turno no jardim',
    ])->assertUnauthorized();
    expect(Hash::check('senha administrativa nova', $user->fresh()->password))->toBeTrue();
});
