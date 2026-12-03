<?php

use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Facade;
use Laravel\Sanctum\PersonalAccessToken;

beforeEach(function () {
    $this->freezeSecond();
    $this->user = User::factory()->create();
});

/** Each call is a new request: guards must not remember the previous user. */
function meStatus(string $token): int
{
    auth()->forgetGuards();

    return test()->withToken($token)->getJson('/api/me')->status();
}

function tokenUsed(User $user, ?DateTimeInterface $usedAt, DateTimeInterface $createdAt): string
{
    $token = $user->createToken('web');
    $token->accessToken->forceFill(['last_used_at' => $usedAt, 'created_at' => $createdAt])->save();

    return $token->plainTextToken;
}

it('keeps a session in use past the idle limit and ends it after 12 idle hours', function () {
    $token = $this->user->createToken('web')->plainTextToken;

    foreach (range(1, 3) as $ignored) {
        $this->travel(11)->hours();
        expect(meStatus($token))->toBe(200);
    }

    $this->travel(12)->hours();
    expect(meStatus($token))->toBe(200);

    $this->travel(12 * 60 + 1)->minutes();
    expect(meStatus($token))->toBe(401);
});

it('ends a session 7 days after login even when it is in use', function () {
    $recent = now()->subMinute();

    expect(meStatus(tokenUsed($this->user, $recent, now()->subDays(7))))->toBe(200)
        ->and(meStatus(tokenUsed($this->user, $recent, now()->subDays(7)->subMinute())))->toBe(401);
});

it('counts from the login when the token was never used', function () {
    expect(meStatus(tokenUsed($this->user, null, now()->subHours(11))))->toBe(200)
        ->and(meStatus(tokenUsed($this->user, null, now()->subHours(13))))->toBe(401);
});

it('does not renew an expired session with the refused request', function () {
    $usedAt = now()->subHours(13);
    $token = tokenUsed($this->user, $usedAt, now()->subDay());

    expect(meStatus($token))->toBe(401)
        ->and(meStatus($token))->toBe(401)
        ->and(PersonalAccessToken::findToken($token)->last_used_at->equalTo($usedAt))->toBeTrue();
});

it('still honours the token own expiration date', function () {
    $token = $this->user->createToken('web', ['*'], now()->subMinute())->plainTextToken;

    expect(meStatus($token))->toBe(401);
});

it('uses the limits of the installation', function () {
    config(['auth.session_idle_minutes' => 30, 'auth.session_max_minutes' => 120]);

    expect(meStatus(tokenUsed($this->user, now()->subMinutes(29), now()->subHour())))->toBe(200)
        ->and(meStatus(tokenUsed($this->user, now()->subMinutes(31), now()->subHour())))->toBe(401)
        ->and(meStatus(tokenUsed($this->user, now(), now()->subMinutes(121))))->toBe(401);
});

it('does not touch the other sessions on a new login', function () {
    $first = $this->user->createToken('web')->plainTextToken;

    $this->postJson('/api/login', ['email' => $this->user->email, 'password' => 'password'])->assertOk();

    expect($this->user->tokens()->count())->toBe(2)->and(meStatus($first))->toBe(200);
});

it('prunes only expired tokens, once a day and inside the scheduler process', function () {
    $valid = [
        tokenUsed($this->user, now()->subHours(11), now()->subDays(6)),
        tokenUsed($this->user, null, now()->subHours(11)),
    ];
    tokenUsed($this->user, now()->subHours(13), now()->subDay());
    tokenUsed($this->user, null, now()->subHours(13));
    tokenUsed($this->user, now(), now()->subDays(8));
    $this->user->createToken('web', ['*'], now()->subMinute());

    Artisan::all(); // The schedule is only filled when the console application starts.
    $event = collect(app(Schedule::class)->events())->firstWhere('description', 'sessions:prune');
    expect($event->expression)->toBe('0 0 * * *')->and($event->command)->toBeNull();
    $event->run(app());

    expect(PersonalAccessToken::count())->toBe(2);
    foreach ($valid as $token) {
        expect(PersonalAccessToken::findToken($token))->not->toBeNull();
    }
});

it('logs in and out with the token only, even from a trusted origin', function (string $header) {
    $this->withHeader($header, config('app.url').'/');

    $login = $this->postJson('/api/login', ['email' => $this->user->email, 'password' => 'password'])->assertOk();
    expect($login->headers->getCookies())->toBe([]);

    $token = $login->json('token');
    expect(meStatus($token))->toBe(200);

    auth()->forgetGuards();
    $this->withToken($token)->postJson('/api/logout')->assertOk();
    expect($this->user->tokens()->count())->toBe(0)->and(meStatus($token))->toBe(401);
})->with(['Referer', 'Origin']);

it('refuses a cookie session that is already authenticated', function () {
    config(['session.driver' => 'database']);
    $forgetRequest = function () {
        foreach (['session', 'session.store', StartSession::class] as $abstract) {
            app()->forgetInstance($abstract);
        }
        auth()->forgetGuards();
        Facade::clearResolvedInstances();
    };
    $forgetRequest();

    // The session of a browser that logged in before the API became token-only.
    $session = app('session')->driver();
    $session->start();
    $session->put(auth()->guard('web')->getName(), $this->user->id);
    $session->save();
    $cookies = [$session->getName() => $session->getId()];
    $forgetRequest();

    $this->withCookies($cookies)
        ->withHeader('Referer', config('app.url').'/')
        ->withCredentials()
        ->getJson('/api/me')
        ->assertUnauthorized();
});
