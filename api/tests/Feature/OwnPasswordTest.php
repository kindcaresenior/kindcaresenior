<?php

use App\Http\Requests\UpdateOwnPasswordRequest;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->user = User::factory()->withRole('caregiver')->create(['password' => Hash::make(STRONG_PASSWORD)]);
    $this->token = $this->user->createToken('web')->plainTextToken;
});

function passwordPayload(array $overrides = []): array
{
    return [
        'current_password' => STRONG_PASSWORD,
        'password' => NEW_PASSWORD,
        'password_confirmation' => NEW_PASSWORD,
        ...$overrides,
    ];
}

it('changes the password, keeps the current token and revokes the others', function () {
    $other = $this->user->createToken('phone')->plainTextToken;

    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload())
        ->assertOk()
        ->assertExactJson(['message' => 'Password updated.']);

    expect($this->user->tokens()->pluck('name')->all())->toBe(['web']);

    auth()->forgetGuards();
    $this->withToken($this->token)->getJson('/api/me')->assertOk();
    auth()->forgetGuards();
    $this->withToken($other)->getJson('/api/me')->assertUnauthorized();
});

it('accepts only the new password at login, with its outer spaces', function () {
    $new = ' SenhaForte123 ';

    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload([
        'password' => $new,
        'password_confirmation' => $new,
    ]))->assertOk();

    $login = function (string $password) {
        // The previous request left `sanctum` as the default guard of this process.
        auth()->forgetGuards();
        auth()->shouldUse('web');

        return $this->withoutToken()->postJson('/api/login', [
            'email' => $this->user->email,
            'password' => $password,
        ]);
    };

    $login(STRONG_PASSWORD)->assertUnprocessable();
    $login($new)->assertOk();
});

it('rejects invalid data without changing the password or the tokens', function (array $overrides, string $field, string $message) {
    $this->user->createToken('phone');

    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload($overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors([$field => $message]);

    expect(Hash::check(STRONG_PASSWORD, $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->tokens()->count())->toBe(2);
})->with([
    'wrong current password' => [['current_password' => 'wrong-password'], 'current_password', 'The password is incorrect.'],
    'missing current password' => [['current_password' => null], 'current_password', 'The current password field is required.'],
    'non-string current password' => [['current_password' => ['password']], 'current_password', 'The current password field must be a string.'],
    'different confirmation' => [['password_confirmation' => 'another-one'], 'password', 'The password field confirmation does not match.'],
    'short password' => [['password' => 'short', 'password_confirmation' => 'short'], 'password', 'The password must be at least 8 characters.'],
    'same password' => [['password' => STRONG_PASSWORD, 'password_confirmation' => STRONG_PASSWORD], 'password', 'The password field and current password must be different.'],
]);

it('never changes another account', function () {
    $victim = User::factory()->withRole('caregiver')->create();
    $victim->createToken('web');

    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload([
        'id' => $victim->id,
        'user_id' => $victim->id,
        'email' => $victim->email,
        'password' => 'OutraSenha789',
        'password_confirmation' => 'OutraSenha789',
    ]))->assertOk();

    expect(Hash::check('password', $victim->fresh()->password))->toBeTrue()
        ->and($victim->tokens()->count())->toBe(1)
        ->and(Hash::check('OutraSenha789', $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->fresh()->email)->toBe($this->user->email);
});

it('requires authentication', function () {
    $this->putJson('/api/me/password', passwordPayload())->assertUnauthorized();
});

it('limits the attempts to six per minute', function () {
    $wrong = passwordPayload(['current_password' => 'wrong-password']);

    foreach (range(1, 6) as $attempt) {
        $this->withToken($this->token)->putJson('/api/me/password', $wrong)->assertUnprocessable();
    }

    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload())->assertTooManyRequests();
    expect(Hash::check(STRONG_PASSWORD, $this->user->fresh()->password))->toBeTrue();
});

it('rejects the change when another request changed the password after the validation', function () {
    $this->user->createToken('phone');

    // Runs after the form request is validated and before the controller.
    $this->app->afterResolving(UpdateOwnPasswordRequest::class, function () {
        User::find($this->user->id)->update(['password' => Hash::make('ChangedElsewhere123')]);
        $this->user->tokens()->where('name', 'web')->delete();
    });

    // Use a different new password to avoid triggering 'different:current_password'
    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload([
        'password' => 'OutraSenha789',
        'password_confirmation' => 'OutraSenha789',
    ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['current_password' => 'The password is incorrect.']);

    expect(Hash::check('ChangedElsewhere123', $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->tokens()->pluck('name')->all())->toBe(['phone']);
});

it('rejects a new password that is already a hash', function (string $hash) {
    $this->user->createToken('phone');

    $this->withToken($this->token)->putJson('/api/me/password', passwordPayload([
        'password' => $hash,
        'password_confirmation' => $hash,
    ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['password' => 'The password must not be a password hash.']);

    expect(Hash::check(STRONG_PASSWORD, $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->tokens()->count())->toBe(2);
})->with([
    'same configuration' => fn () => Hash::make('anything'),
    'higher cost' => fn () => password_hash('anything', PASSWORD_BCRYPT, ['cost' => 13]),
    'another algorithm' => fn () => password_hash('anything', PASSWORD_ARGON2ID),
]);

it('requires the current password when the field is omitted outside first access', function () {
    $this->withToken($this->token)->putJson('/api/me/password', [
        'password' => NEW_PASSWORD,
        'password_confirmation' => NEW_PASSWORD,
    ])->assertUnprocessable()->assertJsonValidationErrors(['current_password' => 'The current password field is required.']);
});
