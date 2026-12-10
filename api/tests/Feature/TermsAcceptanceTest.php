<?php

use App\Models\TermsAcceptance;
use App\Models\User;
use Database\Seeders\BrowserTestSeeder;
use Database\Seeders\PermissionSeeder;

/** Drops the guard cached between requests, so a new token authenticates. */
function forgetGuards(): void
{
    auth()->forgetGuards();
}

function termsHash(): string
{
    return config('legal.terms.content_hashes.pt-BR');
}

function acceptPayload(array $overrides = []): array
{
    return [
        'revision' => config('legal.terms.revision'),
        'locale' => 'pt-BR',
        'content_hash' => config('legal.terms.content_hashes.pt-BR'),
        ...$overrides,
    ];
}

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    config(['legal.terms.final' => true, 'legal.terms.content_hashes.pt-BR' => 'a'.str_repeat('b', 63)]);
});

it('exposes the Terms revision and state publicly, without account data', function () {
    config(['legal.terms.final' => false]);
    $this->getJson('/api/legal/terms')
        ->assertOk()
        ->assertExactJson(['revision' => config('legal.terms.revision'), 'final' => false]);

    config(['legal.terms.final' => true]);
    $this->getJson('/api/legal/terms')
        ->assertOk()
        ->assertJsonPath('final', true);
});

it('never lists the Terms acceptance while the Terms are a draft', function () {
    config(['legal.terms.final' => false]);

    $user = User::factory()->withRole('caregiver')->create();
    expect($user->fresh()->hasAcceptedTerms())->toBeTrue();

    $this->withToken($user->createToken('web')->plainTextToken)->getJson('/api/me')
        ->assertOk()->assertJsonPath('data.pending_actions', []);
});

it('lists the Terms acceptance among the pending actions of the account', function () {
    $user = User::factory()->withRole('caregiver')->create();

    expect($user->fresh()->hasAcceptedTerms())->toBeFalse()
        ->and($user->fresh()->password_must_change)->toBeFalse();

    $me = $this->withToken($user->createToken('web')->plainTextToken)->getJson('/api/me')
        ->assertOk();
    expect($me->json('data.pending_actions'))->toContain('terms_acceptance');

    forgetGuards();
    $settled = User::factory()->withRole('caregiver')->withAcceptedTerms()->create();
    $me = $this->withToken($settled->createToken('web')->plainTextToken)->getJson('/api/me')
        ->assertOk();
    expect($me->json('data.pending_actions'))->toBe([]);
});

it('blocks every authenticated route but the Terms flow while the acceptance is pending', function () {
    $user = User::factory()->withRole('caregiver')->create();
    $token = $user->createToken('web')->plainTextToken;

    $blocked = $this->withToken($token)->getJson('/api/residents');
    $blocked->assertForbidden()->assertJsonPath('code', 'terms_acceptance_required');

    // The Terms flow stays reachable, so the first-access screen can finish.
    forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertOk();
});

it('keeps the password change ahead of the Terms when both are pending', function () {
    $user = User::factory()->withRole('caregiver')->mustChangePassword()->create();
    $token = $user->createToken('web')->plainTextToken;

    $this->withToken($token)->getJson('/api/residents')
        ->assertForbidden()->assertJsonPath('code', 'password_change_required');

    forgetGuards();
    $me = $this->withToken($token)->getJson('/api/me')->assertOk();
    expect($me->json('data.pending_actions'))->toBe(['password_change', 'terms_acceptance']);

    $this->withToken($token)->postJson('/api/terms/accept', acceptPayload())
        ->assertForbidden()->assertJsonPath('code', 'password_change_required');
    expect($user->termsAcceptances()->exists())->toBeFalse();
});

it('accepts the current revision once, recording locale, hash, IP and user agent', function () {
    $user = User::factory()->withRole('caregiver')->create();
    $login = $this->postJson('/api/login', ['email' => $user->email, 'password' => 'password'])
        ->assertOk()->assertJsonPath('user.pending_actions', ['terms_acceptance']);
    $token = $login->json('token');

    forgetGuards();

    $accept = $this->withToken($token)
        ->withHeaders(['User-Agent' => 'Mozilla/5.0 TestRunner'])
        ->postJson('/api/terms/accept', acceptPayload());
    $accept->assertOk()
        ->assertJsonPath('revision', config('legal.terms.revision'))
        ->assertJsonPath('accepted_at', $accept->json('accepted_at'));
    expect($accept->json('accepted_at'))->not()->toBeNull();

    $record = TermsAcceptance::query()->where('user_id', $user->id)->sole();
    expect($record->locale)->toBe('pt-BR')
        ->and($record->content_hash)->toBe(termsHash())
        ->and($record->ip_address)->toBe('127.0.0.1')
        ->and($record->user_agent)->toBe('Mozilla/5.0 TestRunner')
        ->and($record->updated_at)->toBeNull();

    // Accepting again is idempotent: one record, unchanged.
    forgetGuards();
    $this->withToken($token)->postJson('/api/terms/accept', acceptPayload())->assertOk();
    $unchanged = TermsAcceptance::query()->where('user_id', $user->id)->sole();
    expect($unchanged->id)->toBe($record->id)
        ->and($unchanged->accepted_at->format('Y-m-d H:i:s'))->toBe($record->accepted_at->format('Y-m-d H:i:s'));

    // With the acceptance settled, the account leaves the gate.
    forgetGuards();
    $this->withToken($token)->getJson('/api/residents')->assertOk();
    $this->withToken($token)->getJson('/api/users')->assertForbidden()->assertJsonMissingPath('code');
    $this->withToken($token)->getJson('/api/me')
        ->assertOk()->assertJsonPath('data.pending_actions', []);
});

it('refuses a revision, locale, hash or draft state that does not match the published Terms', function (array $overrides, string $field, ?Closure $setup = null) {
    $setup?->call($this);
    $user = User::factory()->withRole('caregiver')->create();
    $token = $user->createToken('web')->plainTextToken;

    $this->withToken($token)->postJson('/api/terms/accept', acceptPayload($overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field)
        ->assertJsonPath('code', $field === 'locale' ? null : 'terms_revision_mismatch');

    // No acceptance was recorded, whatever the pending state reads as.
    expect($user->fresh()->termsAcceptances()->count())->toBe(0);
})->with([
    'old revision' => [['revision' => '2026-01-01'], 'revision'],
    'future revision' => [['revision' => '2030-01-01'], 'revision'],
    'unknown locale' => [['locale' => 'es'], 'locale'],
    'text from another revision' => [['content_hash' => str_repeat('c', 64)], 'content_hash'],
    'draft terms' => [[], 'revision', fn () => config(['legal.terms.final' => false])],
]);

it('refuses a malformed revision with the same validation error', function () {
    config(['legal.terms.final' => true]);
    $user = User::factory()->withRole('caregiver')->create();

    $this->withToken($user->createToken('web')->plainTextToken)
        ->postJson('/api/terms/accept', acceptPayload(['revision' => '09-12-2026']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('revision');
});

it('does not accept draft terms', function () {
    config(['legal.terms.final' => false]);
    $user = User::factory()->withRole('caregiver')->create();
    $token = $user->createToken('web')->plainTextToken;

    $this->withToken($token)->postJson('/api/terms/accept', acceptPayload())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('revision');

    expect($user->fresh()->hasAcceptedTerms())->toBeTrue();
});

it('makes every revision pending again when the current one changes', function () {
    $user = User::factory()->withRole('caregiver')->withAcceptedTerms()->create();
    expect($user->fresh()->hasAcceptedTerms())->toBeTrue();

    config(['legal.terms.revision' => '2030-01-01']);

    expect($user->fresh()->hasAcceptedTerms())->toBeFalse();
    // The old acceptance stays in the table.
    expect(TermsAcceptance::where('user_id', $user->id)->count())->toBe(1);

    $token = $user->createToken('web')->plainTextToken;
    $this->withToken($token)->getJson('/api/residents')
        ->assertForbidden()->assertJsonPath('code', 'terms_acceptance_required');
});

it('keeps the acceptances of a soft deleted user and removes them on force delete', function () {
    $user = User::factory()->withRole('caregiver')->withAcceptedTerms()->create();
    $user->delete();

    expect(TermsAcceptance::where('user_id', $user->id)->count())->toBe(1);

    $user->forceDelete();
    expect(TermsAcceptance::where('user_id', $user->id)->count())->toBe(0);
});

it('requires authentication for the Terms flow', function () {
    $this->postJson('/api/terms/accept', acceptPayload())->assertUnauthorized();
});

it('throttles repeated acceptances', function () {
    $user = User::factory()->withRole('caregiver')->create();
    $token = $user->createToken('web')->plainTextToken;

    // A wrong hash is refused (422) but still burns the throttle attempts.
    for ($attempt = 0; $attempt < 10; $attempt++) {
        $this->withToken($token)->postJson('/api/terms/accept', acceptPayload(['content_hash' => str_repeat('c', 64)]));
    }

    $this->withToken($token)->postJson('/api/terms/accept', acceptPayload())
        ->assertTooManyRequests();
});

it('uses forwarded IPs only from configured proxies', function (array $proxies, string $expectedIp) {
    config(['trustedproxy.proxies' => $proxies]);

    $user = User::factory()->withRole('caregiver')->create();

    $this->withToken($user->createToken('web')->plainTextToken)
        ->withServerVariables(['REMOTE_ADDR' => '192.0.2.10'])
        ->withHeader('X-Forwarded-For', '203.0.113.9')
        ->postJson('/api/terms/accept', acceptPayload())
        ->assertOk();

    expect($user->termsAcceptances()->sole()->ip_address)->toBe($expectedIp);
})->with([
    'untrusted peer' => [['192.0.2.11'], '192.0.2.10'],
    'trusted proxy' => [['192.0.2.0/24'], '203.0.113.9'],
]);

it('prepares the browser test accounts with the current Terms accepted', function () {
    $this->seed(BrowserTestSeeder::class);

    expect(User::count())->toBeGreaterThan(0);
    User::query()->each(fn (User $user) => expect($user->hasAcceptedTerms())->toBeTrue()
        ->and($user->termsAcceptances()->sole()->content_hash)->toBe(config('legal.terms.content_hashes.pt-BR')));
});
