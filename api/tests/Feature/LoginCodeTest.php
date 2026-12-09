<?php

use App\Enums\Status;
use App\Models\User;
use App\Notifications\LoginCode;
use Illuminate\Cache\Events\CacheEvent;
use Illuminate\Cache\Events\RetrievingKey;
use Illuminate\Cache\Events\WritingKey;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Sleep;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\PersonalAccessToken;
use Monolog\Handler\NullHandler;

const INVALID_LOGIN = ['message' => 'The provided credentials are incorrect.'];

beforeEach(function () {
    // The default store in production, with the same atomic operations as Redis.
    config(['auth.login_code_enabled' => true, 'cache.default' => 'database']);
    $this->loginCodeLogging = config('logging.channels.login_code');
    config(['logging.channels.login_code' => ['driver' => 'monolog', 'handler' => NullHandler::class]]);
    $this->freezeSecond();
    Sleep::fake();
    $this->notifications = Notification::getFacadeRoot();
    Notification::fake();
    $this->user = User::factory()->create(['email' => 'ana@example.com']);
});

function tryLogin(string $password = 'password', string $email = 'ana@example.com'): TestResponse
{
    // Each call is a new request from another address: the IP limit has its own test.
    auth()->forgetGuards();
    static $address = 0;
    $address++;

    return test()->withServerVariables(['REMOTE_ADDR' => long2ip(ip2long('10.0.0.0') + $address)])
        ->postJson('/api/login', ['email' => $email, 'password' => $password]);
}

/** Wrong password followed by the right one. */
function openLoginCode(): string
{
    tryLogin('wrong')->assertExactJson(INVALID_LOGIN);

    return tryLogin()->assertStatus(202)->json('challenge');
}

function sentCode(): string
{
    $sent = Notification::sent(new AnonymousNotifiable, LoginCode::class)->last();

    return $sent->toMail(new AnonymousNotifiable)->viewData['code'];
}

function wrongCode(): string
{
    return sentCode() === '000000' ? '111111' : '000000';
}

function sendCode(string $challenge, string $code): TestResponse
{
    auth()->forgetGuards();

    return test()->postJson('/api/login/code', ['challenge' => $challenge, 'code' => $code]);
}

function assertCodeRefused(TestResponse $response, bool $ended): void
{
    $message = 'The login code is invalid or has expired.';
    $response->assertUnprocessable()
        ->assertExactJson(['message' => $message, 'errors' => ['code' => [$message]], 'challenge_ended' => $ended]);
}

/** Runs the callback once, when the login reaches the cache key with this suffix. */
function onceAtCacheKey(string $event, string $suffix, Closure $callback): void
{
    $done = false;
    Event::listen($event, function (CacheEvent $e) use ($suffix, $callback, &$done) {
        if (! $done && str_ends_with($e->key, $suffix)) {
            $done = true;
            $callback();
        }
    });
}

function changePassword(string $password = 'new-password'): void
{
    DB::table('users')->where('email', 'ana@example.com')->update(['password' => Hash::make($password)]);
}

it('keeps the login without code when disabled', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    config(['auth.login_code_enabled' => false]);

    tryLogin('wrong')->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    tryLogin()->assertOk()->assertJsonStructure(['message', 'token', 'user']);
    assertCodeRefused(sendCode($challenge, $code), ended: true);
    Notification::assertSentOnDemandTimes(LoginCode::class, 1);
});

it('signs in directly without a previous mistake, and only with the code after one', function () {
    $direct = tryLogin()->assertOk()->json();
    expect(array_keys($direct))->toBe(['message', 'token', 'user']);
    PersonalAccessToken::query()->delete();

    tryLogin('wrong')->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    $pending = $this->withHeader('Origin', config('app.url'))->postJson('/api/login', [
        'email' => $this->user->email, 'password' => 'password',
    ])->assertStatus(202)->assertJson(['message' => 'Login code required.', 'expires_in' => 600]);

    expect(array_keys($pending->json()))->toBe(['message', 'challenge', 'expires_in', 'resend_in', 'resends_remaining'])
        ->and($pending->headers->getCookies())->toBe([])
        ->and(PersonalAccessToken::count())->toBe(0);
    $this->getJson('/api/me')->assertUnauthorized();
    Notification::assertSentOnDemand(LoginCode::class, fn ($notification, $channels, $notifiable) => $notifiable->routes['mail'] === 'ana@example.com');

    auth()->shouldUse('web');
    $login = sendCode($pending->json('challenge'), sentCode())->assertOk();
    expect(array_keys($login->json()))->toBe(array_keys($direct))
        ->and($login->json('user'))->toBe($direct['user']);
    $this->withToken($login->json('token'))->getJson('/api/me')->assertOk();
});

it('requires the code for 15 minutes, 45 minutes and 3 hours', function () {
    foreach ([15, 45, 180, 180] as $minutes) {
        tryLogin('wrong')->assertUnprocessable();

        $this->travel($minutes * 60 - 1)->seconds();
        $challenge = tryLogin()->assertStatus(202)->json('challenge');
        $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();
        $this->travel(1)->seconds();
    }

    tryLogin()->assertOk();
    tryLogin('wrong');
    $this->travel(15)->minutes();
    tryLogin()->assertOk(); // Back to the first level after a complete login.
});

it('forgets the mistakes 24 hours after the last one', function () {
    tryLogin('wrong');
    tryLogin('wrong');
    $this->travel(24)->hours();
    tryLogin('wrong');
    $this->travel(15)->minutes();

    tryLogin()->assertOk();
});

it('zeroes the mistakes after a login with the code', function () {
    tryLogin('wrong');
    tryLogin('wrong');
    sendCode(openLoginCode(), sentCode())->assertOk();

    tryLogin()->assertOk();
});

it('answers the same to active, inactive and unknown accounts, and never e-mails on a wrong password', function () {
    $this->user->update(['status' => Status::Inactive]);
    User::factory()->create(['email' => 'active@example.com']);

    foreach (['ana@example.com', 'active@example.com', 'unknown@example.com'] as $email) {
        foreach (range(1, 3) as $ignored) {
            tryLogin('wrong', $email)->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
        }
    }
    tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN); // Right password, inactive account.

    Notification::assertNothingSent();
    expect(PersonalAccessToken::count())->toBe(0);
});

it('lets only the first screen use the code and refuses the others like a wrong password', function () {
    $challenge = openLoginCode();
    $code = sentCode();

    $this->travel(2)->minutes();
    $wrong = tryLogin('wrong');
    $right = tryLogin();
    expect($right->getContent())->toBe($wrong->getContent())
        ->and($right->getStatusCode())->toBe(422);
    Notification::assertSentOnDemandTimes(LoginCode::class, 1);

    sendCode($challenge, $code)->assertOk();
});

it('gives every refusal the same minimum time, right password or not', function () {
    openLoginCode();
    Sleep::fake();

    tryLogin('wrong');
    tryLogin(); // Right password, refused because of the open login.
    tryLogin('wrong', 'unknown@example.com');

    // The guard pads the wrong ones up to 200 ms; this is the padding up to 500 ms of all three.
    Sleep::assertSlept(fn ($duration) => $duration->totalMicroseconds > 250_000, 3);
});

it('keeps an open login blocking even when the code is no longer required', function () {
    tryLogin('wrong');
    $this->travel(14)->minutes();
    $challenge = tryLogin()->assertStatus(202)->json('challenge');
    $this->travel(2)->minutes();

    tryLogin()->assertUnprocessable();
    sendCode($challenge, sentCode())->assertOk();
});

it('waits 60 seconds between codes after a cancellation, which does not waive the code', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    $this->deleteJson('/api/login/code', ['challenge' => 'unknown'])->assertNoContent();
    $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();
    $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    $this->travel(60)->seconds();
    $second = tryLogin()->assertStatus(202)->json('challenge');
    // The old challenge cannot touch the new login.
    $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();
    sendCode($second, sentCode())->assertOk();
});

it('ends the login on the fifth wrong code', function () {
    $challenge = openLoginCode();
    $code = sentCode();

    foreach ([false, false, false, false, true] as $ended) {
        assertCodeRefused(sendCode($challenge, wrongCode()), $ended);
    }
    assertCodeRefused(sendCode($challenge, $code), ended: true);
    expect(PersonalAccessToken::count())->toBe(0);

    $this->travel(60)->seconds();
    tryLogin()->assertStatus(202);
});

it('expires after 10 minutes, which wrong codes do not extend', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    $this->travel(599)->seconds();
    assertCodeRefused(sendCode($challenge, wrongCode()), ended: false);
    $this->travel(1)->seconds();

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    tryLogin()->assertStatus(202);
});

it('refuses a used code, an unknown challenge and an account deactivated or deleted meanwhile', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    sendCode($challenge, $code)->assertOk();
    assertCodeRefused(sendCode($challenge, $code), ended: true);
    assertCodeRefused(sendCode('unknown', $code), ended: true);

    $this->travel(60)->seconds();
    $challenge = openLoginCode();
    $this->user->update(['status' => Status::Inactive]);
    assertCodeRefused(sendCode($challenge, wrongCode()), ended: true);
    assertCodeRefused(sendCode($challenge, sentCode()), ended: true);
    $this->user->delete();
    assertCodeRefused(sendCode($challenge, sentCode()), ended: true);
    expect(PersonalAccessToken::count())->toBe(1);
});

it('starts clean after a password change, however it is made', function (Closure $change) {
    $challenge = openLoginCode();
    $code = sentCode();
    $change($this->user);
    auth()->forgetGuards();
    auth()->shouldUse('web');

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    $this->withoutToken();
    tryLogin('new-password')->assertOk(); // No code and no 60 second wait.
})->with([
    'reset link' => function (User $user) {
        test()->postJson('/api/reset-password', [
            'email' => $user->email, 'token' => Password::broker()->createToken($user),
            'password' => 'new-password', 'password_confirmation' => 'new-password',
        ])->assertOk();
    },
    'settings' => function (User $user) {
        test()->withToken($user->createToken('web')->plainTextToken)->putJson('/api/me/password', [
            'current_password' => 'password',
            'password' => 'new-password', 'password_confirmation' => 'new-password',
        ])->assertOk();
    },
    'administrator' => fn (User $user) => $user->update(['password' => 'new-password']),
]);

it('refuses a login whose password changed right after it was read', function (bool $withMistake) {
    if ($withMistake) {
        tryLogin('wrong');
    }
    $changed = false;
    User::retrieved(function (User $user) use (&$changed) {
        if (! $changed && array_key_exists('password', $user->getAttributes())) {
            $changed = true;
            changePassword();
        }
    });

    $response = tryLogin();
    expect($changed)->toBeTrue();

    if ($withMistake) {
        assertCodeRefused(sendCode($response->assertStatus(202)->json('challenge'), sentCode()), ended: true);
    } else {
        $response->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    }
    expect(PersonalAccessToken::count())->toBe(0);
    tryLogin('new-password')->assertOk();
})->with(['without code' => false, 'with code' => true]);

it('refuses a login whose password or status changed just before the token', function (Closure $change, bool $withCode) {
    if ($withCode) {
        $challenge = openLoginCode();
        onceAtCacheKey(RetrievingKey::class, 'login-code-challenge:'.hash('sha256', $challenge), $change);
        assertCodeRefused(sendCode($challenge, sentCode()), ended: true);
    } else {
        onceAtCacheKey(RetrievingKey::class, ':last-login', $change);
        tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    }

    expect(PersonalAccessToken::count())->toBe(0);
})->with([
    'password' => fn () => changePassword(),
    'status' => fn () => DB::table('users')->update(['status' => 'inactive']),
    'e-mail' => fn () => DB::table('users')->update(['email' => 'new@example.com']),
])->with(['without code' => false, 'with code' => true]);

it('does not carry a mistake or a code in progress over to the new password', function (bool $withCode) {
    if ($withCode) {
        tryLogin('wrong');
    }
    $changed = false;
    Event::listen(WritingKey::class, function (WritingKey $event) use ($withCode, &$changed) {
        if (! $changed && str_contains($event->key, $withCode ? 'login-code-challenge' : ':failures')) {
            $changed = true;
            changePassword();
        }
    });
    tryLogin($withCode ? 'password' : 'wrong');
    expect($changed)->toBeTrue();

    tryLogin('new-password')->assertOk()->assertJsonStructure(['token']);
})->with(['mistake' => false, 'code' => true]);

it('ends the open login when the e-mail of the account changes', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    $this->user->update(['email' => 'new@example.com']);

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    expect(PersonalAccessToken::count())->toBe(0);

    // The mistake still counts, so the new address gets its own code, with no wait.
    $second = tryLogin(email: 'new@example.com')->assertStatus(202)->json('challenge');
    Notification::assertSentOnDemand(LoginCode::class, fn ($notification, $channels, $notifiable) => $notifiable->routes['mail'] === 'new@example.com');
    assertCodeRefused(sendCode($challenge, $code), ended: true);
    sendCode($second, sentCode())->assertOk();
});

/**
 * Runs the callback inside another operation, right after its first cache query
 * of this kind on this key, as if it had been so slow that its lock expired.
 */
function onceLockExpiresAfter(string $query, string $key, Closure $callback): void
{
    $done = false;
    DB::listen(function ($event) use ($query, $key, $callback, &$done) {
        if (! $done && str_starts_with($event->sql, $query) && str_contains(json_encode($event->bindings), $key)) {
            $done = true;
            Cache::lock('login-code:'.test()->user->id.':lock')->forceRelease();
            $callback();
        }
    });
}

it('opens one login and sends one e-mail even if the lock expires meanwhile', function () {
    tryLogin('wrong');
    $other = null;
    onceLockExpiresAfter('select', ':last-login', function () use (&$other) {
        $other = tryLogin();
    });

    tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN);

    $challenge = $other->assertStatus(202)->json('challenge');
    Notification::assertSentOnDemandTimes(LoginCode::class, 1);
    sendCode($challenge, sentCode())->assertOk();
});

it('uses the code once even if the lock expires meanwhile', function (Closure $other, int $tokens) {
    $challenge = openLoginCode();
    $code = sentCode();
    onceLockExpiresAfter('select', 'login-code-attempts', fn () => $other($challenge, $code));

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    expect(PersonalAccessToken::count())->toBe($tokens);
})->with([
    'used by another request' => [fn (string $challenge, string $code) => sendCode($challenge, $code)->assertOk(), 1],
    'cancelled' => [fn (string $challenge, string $code) => test()->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent(), 0],
]);

it('refuses a code that expires while it is checked, and leaves the next login alone', function (bool $replaced) {
    $challenge = openLoginCode();
    $code = sentCode();
    $next = null;
    onceLockExpiresAfter('select', 'login-code-attempts', function () use ($replaced, &$next) {
        test()->travel(10)->minutes();
        $next = $replaced ? tryLogin()->assertStatus(202)->json('challenge') : null;
    });

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    expect(PersonalAccessToken::count())->toBe(0);

    if ($replaced) {
        sendCode($next, sentCode())->assertOk();
    }
})->with(['nothing in its place' => false, 'another login in its place' => true]);

it('does not let a late fifth mistake or cancellation close the next login', function (string $operation) {
    $challenge = openLoginCode();
    $wrong = wrongCode();
    $next = null;
    $replace = function () use (&$next) {
        test()->travel(10)->minutes();
        $next = tryLogin()->assertStatus(202)->json('challenge');
    };

    if ($operation === 'mistake') {
        foreach (range(1, 4) as $ignored) {
            sendCode($challenge, $wrong);
        }
        onceLockExpiresAfter('update', 'login-code-attempts', $replace);
        sendCode($challenge, $wrong)->assertUnprocessable();
    } else {
        $done = false;
        User::retrieved(function () use (&$done, $replace) {
            if (! $done) {
                $done = true;
                Cache::lock('login-code:'.test()->user->id.':lock')->forceRelease();
                $replace();
            }
        });
        $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();
    }

    sendCode($next, sentCode())->assertOk();
})->with(['mistake', 'cancellation']);

it('counts every wrong password even if the lock expires between reading and writing the count', function (string $query) {
    onceLockExpiresAfter($query, ':failures:none', function () {
        tryLogin('wrong');
        tryLogin('wrong');
    });
    tryLogin('wrong');

    // Third mistake: 3 hours, whichever request wrote last.
    $this->travel(3 * 60 * 60 - 1)->seconds();
    $challenge = tryLogin()->assertStatus(202)->json('challenge');
    $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();
    $this->travel(1)->seconds();
    tryLogin()->assertOk();
})->with(['after reading' => 'select', 'after creating' => 'insert', 'after counting' => 'update']);

it('does not revive the code when the account goes back to the previous e-mail', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    $this->user->update(['email' => 'new@example.com']);
    $this->user->update(['email' => 'ana@example.com']);

    assertCodeRefused(sendCode($challenge, $code), ended: true);
    expect(PersonalAccessToken::count())->toBe(0);
    sendCode(tryLogin()->assertStatus(202)->json('challenge'), sentCode())->assertOk();
});

it('refuses a login whose e-mail changed and came back just before the token', function () {
    $challenge = openLoginCode();
    onceAtCacheKey(RetrievingKey::class, 'login-code-challenge:'.hash('sha256', $challenge), function () {
        $user = User::sole();
        $user->update(['email' => 'new@example.com']);
        $user->update(['email' => 'ana@example.com']);
    });

    assertCodeRefused(sendCode($challenge, sentCode()), ended: true);
    expect(PersonalAccessToken::count())->toBe(0);
});

it('does not bring a finished login back when a slow wrong code ends after it', function () {
    $challenge = openLoginCode();
    $code = sentCode();
    onceLockExpiresAfter('select', 'login-code-attempts', fn () => sendCode($challenge, $code)->assertOk());
    sendCode($challenge, wrongCode())->assertUnprocessable();

    tryLogin()->assertOk(); // Nothing is left open.
});

it('runs every step under the lock of the account', function () {
    $challenge = openLoginCode();
    Sleep::fake(syncWithCarbon: true);
    $lock = Cache::lock("login-code:{$this->user->id}:lock", 60);
    expect($lock->get())->toBeTrue();

    tryLogin()->assertTooManyRequests();
    tryLogin('wrong')->assertTooManyRequests();
    sendCode($challenge, sentCode())->assertTooManyRequests();
    // Without resend_in, the 429 comes from the lock and not from the resend interval.
    resendCode($challenge)->assertTooManyRequests()->assertJsonMissingPath('resend_in');
    $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertTooManyRequests();
    tryLogin('wrong', 'unknown@example.com')->assertUnprocessable();

    $lock->release();
    sendCode($challenge, sentCode())->assertOk();
});

it('answers 503 and leaves no open login when the e-mail cannot be queued', function () {
    tryLogin('wrong');
    Notification::swap($this->notifications);
    Exceptions::fake();
    Queue::shouldReceive('connection')->with('transactional')->andThrow(new RuntimeException('secret payload'));

    tryLogin()->assertServiceUnavailable()->assertJson(['message' => 'The login code could not be sent.']);
    Exceptions::assertReported(fn (RuntimeException $e) => $e->getMessage() === 'Login code could not be queued (RuntimeException).');

    Notification::fake();
    tryLogin()->assertStatus(202); // Neither an open login nor the 60 second wait is left.
});

it('keeps the code out of the job and the cache', function () {
    Notification::swap($this->notifications);
    $challenge = openLoginCode();

    $payload = DB::table('jobs')->sole()->payload;
    $command = decrypt(json_decode($payload, true)['data']['command']);
    preg_match('/s:6:"(\d{6})"/', $command, $matches);
    $cache = DB::table('cache')->pluck('value')->implode(' ');

    expect($matches[1] ?? null)->not->toBeNull()
        ->and($payload)->not->toContain($matches[1])
        ->and($cache)->toContain('expires_at')
        ->and($cache)->not->toContain("\"{$matches[1]}\"")
        ->and($cache)->not->toContain($challenge);
    sendCode($challenge, $matches[1])->assertOk();
});

it('writes the code and the advice in the e-mail', function () {
    $mail = (new LoginCode('012345', 10))->toMail(new AnonymousNotifiable);

    expect($mail->subject)->not->toContain('012345');
    foreach ($mail->view as $view) {
        expect(view($view, $mail->viewData)->render())->toContain('012345', '10 minutos', 'Esqueci minha senha');
    }
});

it('explains in a replacement e-mail that the original deadline still applies', function () {
    $mail = (new LoginCode('012345', 10, resent: true))->toMail(new AnonymousNotifiable);
    foreach ($mail->view as $view) {
        expect(view($view, $mail->viewData)->render())->toContain('012345', 'desde o primeiro pedido');
    }
});

it('limits the code route by IP apart from the password', function () {
    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.1']);
    for ($attempt = 0; $attempt < 10; $attempt++) {
        sendCode('unknown', '000000')->assertUnprocessable();
    }

    sendCode('unknown', '000000')->assertTooManyRequests();
    $this->postJson('/api/login')->assertUnprocessable();
    $this->deleteJson('/api/login/code', ['challenge' => 'unknown'])->assertNoContent();
});

function resendCode(string $challenge): TestResponse
{
    auth()->forgetGuards();

    return test()->postJson('/api/login/code/resend', ['challenge' => $challenge]);
}

it('resends three times with the same deadline and invalidates each previous code', function () {
    $challenge = openLoginCode();
    $previous = sentCode();
    $resends = [];
    resendCode($challenge)->assertTooManyRequests()->assertJson(['resend_in' => 60, 'resends_remaining' => 3]);

    foreach ([2, 1, 0] as $remaining) {
        $this->travel(60)->seconds();
        resendCode($challenge)->assertOk()->assertExactJson(['resend_in' => 60, 'resends_remaining' => $remaining]);
        assertCodeRefused(sendCode($challenge, $previous), ended: false);
        $previous = sentCode();
        $resends[] = $previous;
    }

    expect(array_unique($resends))->toHaveCount(3);
    $this->travel(60)->seconds();
    resendCode($challenge)->assertTooManyRequests()->assertJson(['resends_remaining' => 0]);
    Notification::assertSentOnDemandTimes(LoginCode::class, 4);
    $this->travel(360)->seconds();
    assertCodeRefused(sendCode($challenge, $previous), ended: true);
});

it('uses the replacement code without resetting attempts', function () {
    $challenge = openLoginCode();
    $previous = sentCode();
    foreach (range(1, 4) as $number) {
        assertCodeRefused(sendCode($challenge, wrongCode()), ended: false);
    }
    $this->travel(60)->seconds();
    resendCode($challenge)->assertOk();
    assertCodeRefused(sendCode($challenge, $previous), ended: true);
    assertCodeRefused(sendCode($challenge, sentCode()), ended: true);
    assertCodeRefused(resendCode($challenge), ended: true);

});

it('waits 60 seconds after a resend before opening another challenge', function (string $ending) {
    $challenge = openLoginCode();
    $this->travel($ending === 'expired' ? 570 : 60)->seconds();
    resendCode($challenge)->assertOk();

    if ($ending === 'cancelled') {
        $this->deleteJson('/api/login/code', ['challenge' => $challenge])->assertNoContent();
    } elseif ($ending === 'attempts') {
        foreach (range(1, 5) as $attempt) {
            assertCodeRefused(sendCode($challenge, wrongCode()), ended: $attempt === 5);
        }
    }

    $elapsed = $ending === 'expired' ? 31 : 1;
    $this->travel($elapsed)->seconds();
    tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    Notification::assertSentOnDemandTimes(LoginCode::class, 2);

    $this->travel(60 - $elapsed)->seconds();
    tryLogin()->assertStatus(202);
    Notification::assertSentOnDemandTimes(LoginCode::class, 3);
})->with(['cancelled', 'attempts', 'expired']);

it('writes support records to the real login channel when the application level is error', function () {
    $path = tempnam(sys_get_temp_dir(), 'login-code-test-');
    expect($path)->toBeString();
    config([
        'logging.default' => 'single',
        'logging.channels.single.level' => 'error',
        'logging.channels.single.path' => "$path-app.log",
        'logging.channels.login_code' => array_replace($this->loginCodeLogging, ['path' => "$path.log"]),
    ]);
    Log::forgetChannel('login_code');
    Log::forgetChannel('single');

    try {
        $challenge = openLoginCode();
        $this->travel(60)->seconds();
        resendCode($challenge)->assertOk();
        $code = sentCode();
        for ($i = 1; $i <= 10; $i++) {
            assertCodeRefused(sendCode($challenge, wrongCode()), ended: $i % 5 === 0);
            if ($i === 5) {
                $this->travel(60)->seconds();
                $challenge = tryLogin()->assertStatus(202)->json('challenge');
            }
        }
        Log::info('Ordinary application message.');

        $files = glob("$path-????-??-??.log");
        expect($files)->toHaveCount(1);
        $records = file_get_contents($files[0]);
        expect($records)
            ->toContain('Login code queued.', '"resend":true', 'Login code challenge ended after wrong codes.', 'Login suspended after wrong codes.', '"user_id":'.$this->user->id)
            ->not->toContain($challenge, $code, '"code":', '"challenge":');
        expect(is_file("$path-app.log") ? file_get_contents("$path-app.log") : '')
            ->not->toContain('Ordinary application message.');
    } finally {
        Log::forgetChannel('login_code');
        Log::forgetChannel('single');
        foreach (glob("$path*") as $file) {
            unlink($file);
        }
    }
});

it('keeps every limit and response when the login log cannot be written', function () {
    // A regular file as the parent directory fails for any user, root included.
    $file = tempnam(sys_get_temp_dir(), 'login-code-test-');
    $errors = ini_set('error_log', "$file-php");
    config(['logging.channels.login_code' => array_replace($this->loginCodeLogging, ['path' => "$file/login-code.log"])]);
    Log::forgetChannel('login_code');

    try {
        $challenge = openLoginCode();
        $this->travel(60)->seconds();
        resendCode($challenge)->assertOk();
        for ($i = 1; $i <= 10; $i++) {
            assertCodeRefused(sendCode($challenge, wrongCode()), ended: $i % 5 === 0);
            if ($i === 5) {
                assertCodeRefused(sendCode($challenge, sentCode()), ended: true);
                $this->travel(60)->seconds();
                $challenge = tryLogin()->assertStatus(202)->json('challenge');
            }
        }

        $this->travel(60)->seconds();
        tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
        expect(PersonalAccessToken::count())->toBe(0)
            ->and(file_get_contents("$file-php"))->toContain('The login code log could not be written.');
    } finally {
        ini_set('error_log', (string) $errors);
        Log::forgetChannel('login_code');
        foreach (glob("$file*") as $path) {
            unlink($path);
        }
    }
});

it('accepts the replacement code and ends the challenge', function () {
    $challenge = openLoginCode();
    $oldCode = sentCode();
    $this->travel(60)->seconds();

    resendCode($challenge)->assertOk();
    assertCodeRefused(sendCode($challenge, $oldCode), ended: false);
    sendCode($challenge, sentCode())->assertOk()->assertJsonStructure(['token']);
    assertCodeRefused(resendCode($challenge), ended: true);
});

it('uses a separate IP limit for resending', function () {
    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.2']);
    foreach (range(1, 6) as $ignored) {
        assertCodeRefused(resendCode('unknown'), ended: true);
    }
    $this->withHeader('Origin', config('cors.allowed_origins')[0]);
    $limited = resendCode('unknown')->assertTooManyRequests()->assertHeader('Retry-After');
    expect($limited->headers->get('Access-Control-Expose-Headers'))->toContain('Retry-After');
    assertCodeRefused(sendCode('unknown', '000000'), ended: true);
});

it('keeps the previous code and rolls back the replacement job if resending fails', function (bool $duringQueue) {
    $challenge = openLoginCode();
    $previous = sentCode();
    $this->travel(60)->seconds();
    Notification::swap($this->notifications);
    Exceptions::fake();
    if ($duringQueue) {
        Queue::shouldReceive('connection')->with('transactional')->andThrow(new RuntimeException('secret payload'));
    } else {
        onceAtCacheKey(WritingKey::class, 'login-code-resends:'.$this->user->id, function () {
            throw new RuntimeException('secret payload');
        });
    }

    resendCode($challenge)->assertServiceUnavailable();
    $this->assertDatabaseCount('jobs', 0);
    sendCode($challenge, $previous)->assertOk();
})->with(['while enqueuing' => true, 'while saving the replacement' => false]);

it('suspends after ten wrong codes across challenges until the first error reaches 24 hours or the password is reset', function (bool $reset) {
    $challenge = openLoginCode();
    for ($i = 1; $i <= 10; $i++) {
        assertCodeRefused(sendCode($challenge, wrongCode()), ended: $i % 5 === 0);
        if ($i === 5) {
            $this->travel(60)->seconds();
            $challenge = tryLogin()->assertStatus(202)->json('challenge');
        }
    }

    $this->travel(4)->hours();
    tryLogin()->assertUnprocessable()->assertExactJson(INVALID_LOGIN);
    expect(PersonalAccessToken::count())->toBe(0);
    Notification::assertSentOnDemandTimes(LoginCode::class, 2);
    if ($reset) {
        $this->postJson('/api/reset-password', [
            'email' => $this->user->email,
            'token' => Password::broker()->createToken($this->user),
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertOk();
        tryLogin('new-password')->assertOk()->assertJsonStructure(['token']);

        return;
    }
    $this->travel(20 * 3600 - 60)->seconds();
    tryLogin()->assertOk();
})->with(['expires' => false, 'password reset' => true]);

it('does not carry a wrong code counted during a password change to the new password', function () {
    $challenge = openLoginCode();
    for ($i = 1; $i <= 9; $i++) {
        assertCodeRefused(sendCode($challenge, wrongCode()), ended: $i === 5);
        if ($i === 5) {
            $this->travel(60)->seconds();
            $challenge = tryLogin()->assertStatus(202)->json('challenge');
        }
    }
    onceLockExpiresAfter('update', ':wrong-codes', fn () => changePassword());
    assertCodeRefused(sendCode($challenge, wrongCode()), ended: true);
    tryLogin('new-password')->assertOk()->assertJsonStructure(['token']);
});

it('refuses a valid login code when the temporary password expires before completion', function () {
    $this->user->update(['password_must_change' => true, 'temporary_password_expires_at' => now()->addMinute()]);
    $challenge = openLoginCode();
    $this->travel(2)->minutes();

    sendCode($challenge, sentCode())->assertUnprocessable()->assertJsonPath('code', 'temporary_password_expired');
    expect($this->user->tokens()->count())->toBe(0);
});
