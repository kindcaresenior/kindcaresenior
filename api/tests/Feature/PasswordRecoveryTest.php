<?php

use App\Enums\Status;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Database\Events\TransactionCommitting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Sleep;

beforeEach(function () {
    Sleep::fake();
    // Set here, not read from the developer's .env.
    config(['app.web_url' => 'https://client.example/', 'auth.password_recovery_min_response_ms' => 1000]);
    $this->seed(PermissionSeeder::class);
    $this->user = User::factory()->withRole('caregiver')->create();
});

it('queues a single encrypted link in the primary database', function () {
    config(['queue.default' => 'sync', 'queue.connections.database.connection' => 'unavailable']);
    $email = ['email' => $this->user->email];

    $expected = $this->postJson('/api/forgot-password', $email)->assertOk()->json();
    $this->postJson('/api/forgot-password', $email)->assertExactJson($expected);
    $this->postJson('/api/forgot-password', ['email' => 'unknown@example.com'])->assertExactJson($expected);

    $inactive = User::factory()->withRole('caregiver')->create(['status' => Status::Inactive]);
    $this->postJson('/api/forgot-password', ['email' => $inactive->email])->assertExactJson($expected);
    $inactive->delete();
    $this->postJson('/api/forgot-password', ['email' => $inactive->email])->assertExactJson($expected);

    $this->assertDatabaseCount('jobs', 1);
    $this->assertDatabaseCount('password_reset_tokens', 1);

    $payload = json_decode(DB::table('jobs')->value('payload'), true, flags: JSON_THROW_ON_ERROR);
    $command = $payload['data']['command'];
    expect($command)->not->toContain('redefinir-senha', $this->user->email);
    $serialized = decrypt($command);
    expect($serialized)->toContain('https://client.example/redefinir-senha?token=');
    preg_match('/token=([^&]+)&email=/', $serialized, $matches);
    expect(Password::broker()->tokenExists($this->user, $matches[1]))->toBeTrue();
});

it('returns the generic response and rolls back an unsuccessful enqueue', function () {
    Exceptions::fake();
    Queue::shouldReceive('connection')->once()->with('transactional')->andThrow(new RuntimeException('Failed to enqueue.'));
    $expected = $this->postJson('/api/forgot-password', ['email' => 'unknown@example.com'])->assertOk()->json();
    $this->postJson('/api/forgot-password', ['email' => $this->user->email])->assertExactJson($expected);

    $this->assertDatabaseCount('password_reset_tokens', 0);
    $this->assertDatabaseCount('jobs', 0);
    Exceptions::assertReported(fn (RuntimeException $exception) => $exception->getMessage() === 'Password recovery link issuance failed (RuntimeException).');
});

it('allows retry after a missing web URL is corrected', function () {
    Exceptions::fake();
    config(['app.web_url' => null]);
    $email = ['email' => $this->user->email];
    $this->postJson('/api/forgot-password', $email)->assertOk();
    $this->assertDatabaseCount('password_reset_tokens', 0);
    $this->assertDatabaseCount('jobs', 0);

    config(['app.web_url' => 'https://client.example']);
    $this->postJson('/api/forgot-password', $email)->assertOk();
    $this->assertDatabaseCount('jobs', 1);
});

it('validates the new password without consuming the link, then resets it once and revokes access', function () {
    $access = $this->user->createToken('web')->plainTextToken;
    $password = ' new-password ';
    $payload = [
        'email' => $this->user->email,
        'token' => Password::broker()->createToken($this->user),
        'password' => $password,
        'password_confirmation' => $password,
    ];

    $hash = Hash::make('a-password');
    foreach (['short', $hash] as $invalid) {
        $this->postJson('/api/reset-password', array_replace($payload, [
            'password' => $invalid, 'password_confirmation' => $invalid,
        ]))->assertUnprocessable()->assertJsonValidationErrors('password');
    }
    $this->postJson('/api/reset-password', array_replace($payload, [
        'password_confirmation' => 'different',
    ]))->assertUnprocessable()->assertJsonValidationErrors('password');
    expect($this->user->tokens()->count())->toBe(1);

    $this->postJson('/api/reset-password', $payload)->assertOk();
    $this->postJson('/api/reset-password', $payload)->assertUnprocessable()->assertJsonValidationErrors('token');
    $this->withToken($access)->getJson('/api/me')->assertUnauthorized();
    $this->assertDatabaseCount('password_reset_tokens', 0);

    auth()->forgetGuards();
    auth()->shouldUse('web');
    $this->withoutToken()->postJson('/api/login', ['email' => $this->user->email, 'password' => 'password'])->assertUnprocessable();
    $this->postJson('/api/login', ['email' => $this->user->email, 'password' => $password])->assertOk();
});

it('rejects invalid, expired, cross-account and inactive links identically', function () {
    $token = Password::broker()->createToken($this->user);
    $other = User::factory()->withRole('caregiver')->create();
    $payload = [
        'email' => $this->user->email,
        'token' => $token,
        'password' => 'new-password',
        'password_confirmation' => 'new-password',
    ];

    $expected = $this->postJson('/api/reset-password', array_replace($payload, ['token' => 'invalid']))
        ->assertUnprocessable()->assertJsonValidationErrors('token')->json();
    foreach ([$other->email, 'unknown@example.com'] as $email) {
        $this->postJson('/api/reset-password', array_replace($payload, ['email' => $email]))->assertExactJson($expected);
    }
    $this->travel(61)->minutes();
    $this->postJson('/api/reset-password', $payload)->assertExactJson($expected);
    $this->travelBack();
    $this->user->update(['status' => Status::Inactive]);
    $this->postJson('/api/reset-password', $payload)->assertExactJson($expected);
    expect(Hash::check('password', $this->user->fresh()->password))->toBeTrue();
});

it('invalidates a pending link when changing the password in settings', function () {
    $token = Password::broker()->createToken($this->user);
    $this->withToken($this->user->createToken('web')->plainTextToken)->putJson('/api/me/password', [
        'current_password' => 'password',
        'password' => 'new-password',
        'password_confirmation' => 'new-password',
    ])->assertOk();

    expect(Password::broker()->tokenExists($this->user, $token))->toBeFalse();
});

it('limits login, recovery requests and resets independently', function () {
    for ($attempt = 0; $attempt < 6; $attempt++) {
        $this->postJson('/api/login')->assertUnprocessable();
        $this->postJson('/api/forgot-password')->assertUnprocessable();
        $this->postJson('/api/reset-password')->assertUnprocessable();
    }

    $this->postJson('/api/login')->assertTooManyRequests();
    $this->postJson('/api/forgot-password')->assertTooManyRequests();
    $this->postJson('/api/reset-password')->assertTooManyRequests();
});

it('applies the same response floor to unknown and active accounts on both recovery routes', function () {
    Password::broker()->createToken($this->user);

    foreach ([$this->user->email, 'unknown@example.com'] as $email) {
        $this->postJson('/api/reset-password', [
            'email' => $email,
            'token' => 'invalid-token',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    // Allow a new link to be issued so the active account also exercises the hash and job creation.
    Password::broker()->deleteToken($this->user);
    foreach ([$this->user->email, 'unknown@example.com'] as $email) {
        $this->postJson('/api/forgot-password', ['email' => $email])->assertOk();
    }

    Sleep::assertSleptTimes(4);
    Sleep::assertSlept(fn ($duration) => $duration->totalMicroseconds > 750_000
        && $duration->totalMicroseconds <= 1_000_000, 4);
});

it('rolls back the token and queued job when the database transaction is lost before commit', function () {
    Exceptions::fake();
    $expected = $this->postJson('/api/forgot-password', ['email' => 'unknown@example.com'])->assertOk()->json();
    $rowsAtCommit = null;
    DB::getEventDispatcher()->listen(TransactionCommitting::class, function (TransactionCommitting $event) use (&$rowsAtCommit) {
        if ($rowsAtCommit !== null) {
            return;
        }

        $rowsAtCommit = [
            $event->connection->table('password_reset_tokens')->count(),
            $event->connection->table('jobs')->count(),
        ];

        // Simulate the server discarding the open transaction before PDO can commit it.
        $event->connection->getPdo()->rollBack();
    });

    $email = ['email' => $this->user->email];
    $this->postJson('/api/forgot-password', $email)->assertExactJson($expected);

    expect($rowsAtCommit)->toBe([1, 1]);
    $this->assertDatabaseCount('password_reset_tokens', 0);
    $this->assertDatabaseCount('jobs', 0);
    Exceptions::assertReported(RuntimeException::class);

    $this->postJson('/api/forgot-password', $email)->assertExactJson($expected);
    $this->assertDatabaseCount('password_reset_tokens', 1);
    $this->assertDatabaseCount('jobs', 1);
});

it('requires TLS on the SMTP transport by default and supports explicit opt-out', function () {
    // Read the default as if the variable were unset: a local .env may opt out for MailHog.
    [$server, $env, $process] = [$_SERVER, $_ENV, getenv('MAIL_REQUIRE_TLS')];
    try {
        unset($_SERVER['MAIL_REQUIRE_TLS'], $_ENV['MAIL_REQUIRE_TLS']);
        putenv('MAIL_REQUIRE_TLS');
        $default = (require config_path('mail.php'))['mailers']['smtp']['require_tls'];
    } finally {
        [$_SERVER, $_ENV] = [$server, $env];
        putenv($process === false ? 'MAIL_REQUIRE_TLS' : "MAIL_REQUIRE_TLS={$process}");
    }

    expect($default)->toBeTrue();
    config([
        'mail.mailers.smtp.url' => null,
        'mail.mailers.smtp.scheme' => 'smtp',
        'mail.mailers.smtp.require_tls' => $default,
    ]);

    expect(Mail::mailer('smtp')->getSymfonyTransport()->isTlsRequired())->toBeTrue();

    config(['mail.mailers.smtp.require_tls' => false]);
    Mail::purge('smtp');

    expect(Mail::mailer('smtp')->getSymfonyTransport()->isTlsRequired())->toBeFalse();
});
