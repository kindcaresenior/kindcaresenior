<?php

use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;

const CHROME_WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

beforeEach(function () {
    $this->freezeSecond();
    $this->user = User::factory()->create();
});

function signIn(User $user, string $userAgent = CHROME_WINDOWS): string
{
    auth()->forgetGuards();
    auth()->shouldUse('web');

    return test()->withoutToken()
        ->withHeader('User-Agent', $userAgent)
        ->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
        ->assertOk()
        ->json('token');
}

function asSession(string $token)
{
    auth()->forgetGuards();

    return test()->withToken($token);
}

function sessionId(string $token): int
{
    return PersonalAccessToken::findToken($token)->id;
}

it('lists the valid sessions of the account and marks the current one', function () {
    $phone = signIn($this->user, 'Phone');
    $this->travel(1)->hours();
    $laptop = signIn($this->user);
    $expired = signIn($this->user, 'Expired');
    PersonalAccessToken::findToken($expired)->forceFill(['created_at' => now()->subDays(8)])->save();
    PersonalAccessToken::findToken(signIn($this->user, 'Own date'))->forceFill(['expires_at' => now()->subMinute()])->save();
    signIn(User::factory()->create(), 'Someone else');

    $response = asSession($phone)->getJson('/api/me/sessions')->assertOk();

    $response->assertExactJson(['data' => [
        [
            'id' => sessionId($phone),
            'user_agent' => 'Phone',
            'is_current' => true,
            'created_at' => now()->subHour()->toIso8601String(),
            'last_used_at' => now()->toIso8601String(),
        ],
        [
            'id' => sessionId($laptop),
            'user_agent' => CHROME_WINDOWS,
            'is_current' => false,
            'created_at' => now()->toIso8601String(),
            'last_used_at' => now()->toIso8601String(),
        ],
    ]]);
});

it('keeps the first device signed in when a second one signs in', function () {
    $first = signIn($this->user, 'First');
    $second = signIn($this->user, 'Second');

    asSession($first)->getJson('/api/me')->assertOk();
    asSession($second)->getJson('/api/me/sessions')->assertOk()->assertJsonCount(2, 'data');
});

it('ends only the chosen session', function () {
    $current = signIn($this->user);
    $chosen = signIn($this->user);
    $other = signIn($this->user);

    asSession($current)->deleteJson('/api/me/sessions/'.sessionId($chosen))->assertOk();

    asSession($chosen)->getJson('/api/me')->assertUnauthorized();
    asSession($other)->getJson('/api/me')->assertOk();
    asSession($current)->getJson('/api/me')->assertOk();
});

it('ends every session but the current one, only in this account', function () {
    $current = signIn($this->user);
    signIn($this->user);
    signIn($this->user);
    $stranger = signIn(User::factory()->create());

    asSession($current)->deleteJson('/api/me/sessions')->assertOk();

    expect($this->user->tokens()->pluck('id')->all())->toBe([sessionId($current)]);
    asSession($current)->getJson('/api/me')->assertOk();
    asSession($stranger)->getJson('/api/me')->assertOk();
});

it('answers 404 for a session of another account or one that does not exist', function () {
    $current = signIn($this->user);
    $stranger = signIn(User::factory()->create());

    foreach ([sessionId($stranger), 999999, 'abc', '99999999999999999999999'] as $id) {
        asSession($current)->deleteJson("/api/me/sessions/{$id}")->assertNotFound();
    }

    asSession($stranger)->getJson('/api/me')->assertOk();
});

it('refuses to end the current session', function () {
    $current = signIn($this->user);

    asSession($current)->deleteJson('/api/me/sessions/'.sessionId($current))->assertUnprocessable();

    asSession($current)->getJson('/api/me')->assertOk();
});

it('requires authentication', function () {
    $this->getJson('/api/me/sessions')->assertUnauthorized();
    $this->deleteJson('/api/me/sessions')->assertUnauthorized();
    $this->deleteJson('/api/me/sessions/1')->assertUnauthorized();
});

it('signs in with any user agent and stores what fits', function (string $sent, ?string $stored) {
    $token = signIn($this->user, $sent);

    expect(PersonalAccessToken::findToken($token)->user_agent)->toBe($stored);
    asSession($token)->getJson('/api/me/sessions')->assertOk()->assertJsonPath('data.0.user_agent', $stored);
})->with([
    'missing' => ['', null],
    'blank' => ['   ', null],
    'too long' => [str_repeat('é', 400), str_repeat('é', 255)],
    'invalid bytes' => ["Browser \xC3\x28", 'Browser ?('],
]);
