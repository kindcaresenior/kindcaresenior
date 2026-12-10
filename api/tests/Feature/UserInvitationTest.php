<?php

use App\Enums\Status;
use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\Facility;
use App\Models\User;
use App\Models\UserInvitation;
use App\Notifications\UserInvitationLink;
use App\Services\UserInvitationService;
use Database\Seeders\EmployeePositionSeeder;
use Database\Seeders\PermissionSeeder;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;
use Symfony\Component\Mailer\Exception\TransportException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;

const INVITATION_GENERIC_ERROR = 'This invitation link is invalid or has expired.';

function enableInvitations(): void
{
    config([
        'auth.invitations.enabled' => true,
        'mail.default' => 'array',
        'app.web_url' => 'https://client.example/',
    ]);
}

/** Drops the acting user, so the next request is a guest or uses its own token. */
function signOutInvitationActor(): void
{
    auth()->forgetGuards();
    auth()->shouldUse('web');
}

function invitationPayload(array $overrides = []): array
{
    return [
        'name' => 'Pessoa Convidada',
        'email' => 'convidada@example.com',
        'role' => 'caregiver',
        'send_invitation' => true,
        ...$overrides,
    ];
}

/** Token of the last invitation e-mailed to the address (with Notification::fake). */
function invitationTokenFor(string $email): string
{
    $url = null;
    Notification::assertSentOnDemand(UserInvitationLink::class, function (UserInvitationLink $notification, array $channels, AnonymousNotifiable $notifiable) use ($email, &$url) {
        if ($notifiable->routeNotificationFor('mail') !== $email) {
            return false;
        }
        $url = $notification->toMail($notifiable)->viewData['url'];

        return true;
    });

    expect($url)->toStartWith('https://client.example/criar-senha#token=');

    return substr($url, strlen('https://client.example/criar-senha#token='));
}

function acceptInvitation(string $token, string $password = NEW_PASSWORD)
{
    return test()->postJson('/api/invitations/accept', [
        'token' => $token,
        'password' => $password,
        'password_confirmation' => $password,
    ]);
}

function inviteUser(User $admin, array $overrides = []): User
{
    test()->actingAs($admin)->postJson('/api/users', invitationPayload($overrides))->assertCreated();
    signOutInvitationActor();

    return User::query()->where('email', $overrides['email'] ?? 'convidada@example.com')->sole();
}

/** Messages delivered by the array mailer. */
function deliveredInvitations()
{
    return app('mail.manager')->mailer('array')->getSymfonyTransport()->messages();
}

function runInvitationWorker(): void
{
    test()->artisan('queue:work', ['connection' => 'transactional', '--once' => true, '--sleep' => 0])->assertSuccessful();
}

beforeEach(function () {
    Sleep::fake();
    $this->seed(PermissionSeeder::class);
    $this->admin = User::factory()->withRole('admin')->withAcceptedTerms()->create();
});

// ---------------------------------------------------------------------------
// Installation flag
// ---------------------------------------------------------------------------

it('refuses send_invitation and reports the feature off while the flag is off', function () {
    Notification::fake();
    config(['auth.invitations.enabled' => false, 'mail.default' => 'array']);

    $this->actingAs($this->admin)->postJson('/api/users', invitationPayload())
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['send_invitation' => UserInvitationService::DISABLED_MESSAGE]);
    $this->getJson('/api/me')->assertOk()->assertJsonPath('data.features.invitations', false);

    $this->assertDatabaseCount('user_invitations', 0);
    Notification::assertNothingSent();
});

it('keeps invitations off with the log mailer even with the flag on', function () {
    Notification::fake();
    enableInvitations();
    config(['mail.default' => 'log']);

    $this->actingAs($this->admin)->postJson('/api/users', invitationPayload())
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['send_invitation' => UserInvitationService::DISABLED_MESSAGE]);
    $this->getJson('/api/me')->assertJsonPath('data.features.invitations', false);

    // A mailer that can fall back to the log counts as the log.
    config(['mail.default' => 'failover', 'mail.mailers.failover' => ['transport' => 'failover', 'mailers' => ['smtp', 'log']]]);
    $this->getJson('/api/me')->assertJsonPath('data.features.invitations', false);

    config(['mail.default' => 'smtp']);
    $this->getJson('/api/me')->assertJsonPath('data.features.invitations', true);
});

it('does not accept a password with the invitation and still requires one without it', function () {
    Notification::fake();
    enableInvitations();

    $this->actingAs($this->admin)->postJson('/api/users', invitationPayload(['password' => STRONG_PASSWORD]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['password' => 'The password is not accepted with an e-mail invitation.']);
    $this->postJson('/api/users', invitationPayload(['send_invitation' => false]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('password');
    $this->postJson('/api/users', invitationPayload(['status' => 'inactive']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['send_invitation' => 'Only an active user can be invited.']);

    $this->assertDatabaseCount('user_invitations', 0);
});

// ---------------------------------------------------------------------------
// Creation, e-mail and acceptance
// ---------------------------------------------------------------------------

it('creates an invited account nobody can sign in to and e-mails the link', function () {
    Notification::fake();
    enableInvitations();

    $response = $this->actingAs($this->admin)->postJson('/api/users', invitationPayload())->assertCreated();
    $response->assertJsonPath('data.invitation.status', UserInvitation::PENDING);
    signOutInvitationActor();

    $user = User::query()->where('email', 'convidada@example.com')->sole();
    expect($user->password_must_change)->toBeFalse()
        ->and($user->temporary_password_expires_at)->toBeNull()
        ->and($user->password_changed_at)->toBeNull()
        ->and($user->hasRole('caregiver'))->toBeTrue();

    $token = invitationTokenFor($user->email);
    $invitation = UserInvitation::query()->sole();
    expect(strlen($token))->toBe(43)
        ->and($invitation->token_hash)->toBe(hash('sha256', $token))
        ->and($invitation->invited_by)->toBe($this->admin->id)
        ->and($invitation->expires_at->diffInSeconds(now()->addHours(48), true))->toBeLessThan(2.0)
        ->and(json_encode($response->json()))->not->toContain($token, $invitation->token_hash);

    // No password anyone knows: no guess opens the account.
    foreach (['password', STRONG_PASSWORD, NEW_PASSWORD, $token, $invitation->token_hash] as $guess) {
        $this->postJson('/api/login', ['email' => $user->email, 'password' => $guess])->assertUnprocessable();
    }
});

it('lets the person create the password once and sign in without a pending change', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $token = invitationTokenFor($user->email);

    acceptInvitation($token)->assertOk()->assertExactJson(['message' => 'Password created successfully.']);

    $user->refresh();
    expect(Hash::check(NEW_PASSWORD, $user->password))->toBeTrue()
        ->and($user->password_must_change)->toBeFalse()
        ->and($user->password_changed_at)->not->toBeNull()
        ->and($user->tokens()->count())->toBe(0)
        ->and(UserInvitation::query()->sole()->accepted_at)->not->toBeNull();

    $login = $this->postJson('/api/login', ['email' => $user->email, 'password' => NEW_PASSWORD])->assertOk();
    $login->assertJsonPath('user.pending_actions', []);

    // Single use, also with another password.
    acceptInvitation($token, 'OutraSenha789')->assertUnprocessable()
        ->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);
    expect(Hash::check(NEW_PASSWORD, $user->fresh()->password))->toBeTrue();
});

it('still asks for the final Terms after the invitation', function () {
    Notification::fake();
    enableInvitations();
    config(['legal.terms.final' => true]);
    $user = inviteUser($this->admin);

    acceptInvitation(invitationTokenFor($user->email))->assertOk();

    $this->postJson('/api/login', ['email' => $user->email, 'password' => NEW_PASSWORD])
        ->assertOk()
        ->assertJsonPath('user.pending_actions', ['terms_acceptance']);
});

it('validates the password policy without consuming the invitation', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $token = invitationTokenFor($user->email);

    acceptInvitation($token, 'password')->assertUnprocessable()->assertJsonValidationErrors('password');
    $this->postJson('/api/invitations/accept', ['token' => $token, 'password' => NEW_PASSWORD, 'password_confirmation' => 'Outra'])
        ->assertUnprocessable()->assertJsonValidationErrors('password');

    acceptInvitation($token)->assertOk();
});

it('gives the same answer to an unknown, expired, revoked or replaced token', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $first = invitationTokenFor($user->email);
    $generic = acceptInvitation('unknown-token')->assertUnprocessable()->json();
    expect($generic)->toBe(['message' => INVITATION_GENERIC_ERROR, 'errors' => ['token' => [INVITATION_GENERIC_ERROR]]]);

    // Replaced by a resend.
    Notification::fake();
    $this->actingAs($this->admin)->postJson("/api/users/{$user->id}/invitation")->assertOk();
    signOutInvitationActor();
    $second = invitationTokenFor($user->email);
    acceptInvitation($first)->assertExactJson($generic);

    // Expired.
    $this->travel(48)->hours();
    acceptInvitation($second)->assertExactJson($generic);
    $this->travelBack();

    // Revoked.
    Notification::fake();
    $this->actingAs($this->admin)->postJson("/api/users/{$user->id}/invitation")->assertOk();
    $third = invitationTokenFor($user->email);
    $this->deleteJson("/api/users/{$user->id}/invitation")->assertOk()->assertJsonPath('data.invitation.status', UserInvitation::REVOKED);
    signOutInvitationActor();
    acceptInvitation($third)->assertExactJson($generic);

    expect($user->fresh()->password_changed_at)->toBeNull();
});

it('lets only one of two acceptances of the same token through', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $token = invitationTokenFor($user->email);

    // The second request reads the invitation before the first consumes it:
    // the conditional update still lets a single one change the password.
    $invitation = UserInvitation::query()->sole();
    $consumed = UserInvitation::query()->whereKey($invitation->id)->whereNull('accepted_at')->update(['accepted_at' => now()]);
    expect($consumed)->toBe(1);
    acceptInvitation($token)->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);

    UserInvitation::query()->whereKey($invitation->id)->update(['accepted_at' => null]);
    acceptInvitation($token)->assertOk();
    acceptInvitation($token, 'OutraSenha789')->assertUnprocessable();
    expect(Hash::check(NEW_PASSWORD, $user->fresh()->password))->toBeTrue();
});

it('never mixes recovery and invitation tokens', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $invitationToken = invitationTokenFor($user->email);
    $resetToken = Password::broker()->createToken($user);

    acceptInvitation($resetToken)->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);
    $this->postJson('/api/reset-password', [
        'email' => $user->email,
        'token' => $invitationToken,
        'password' => NEW_PASSWORD,
        'password_confirmation' => NEW_PASSWORD,
    ])->assertUnprocessable()->assertJsonValidationErrors('token');

    expect($user->fresh()->password_changed_at)->toBeNull();
});

it('refuses the invitation of an inactive or deleted account', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $token = invitationTokenFor($user->email);

    // Bypasses the model events, which would also revoke the invitation.
    User::query()->whereKey($user->id)->update(['status' => Status::Inactive->value]);
    acceptInvitation($token)->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);

    User::query()->whereKey($user->id)->update(['status' => Status::Active->value, 'deleted_at' => now()]);
    acceptInvitation($token)->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);
});

// ---------------------------------------------------------------------------
// Automatic revocation: every password write, e-mail change, deactivation and
// deletion ends the open invitation.
// ---------------------------------------------------------------------------

dataset('revoking changes', [
    'admin sets a password' => [fn (User $admin, User $user) => test()->actingAs($admin)->putJson("/api/users/{$user->id}", ['password' => STRONG_PASSWORD, 'password_confirmation' => STRONG_PASSWORD])->assertOk()],
    'admin changes the email' => [fn (User $admin, User $user) => test()->actingAs($admin)->putJson("/api/users/{$user->id}", ['email' => 'nova@example.com'])->assertOk()],
    'admin deactivates' => [fn (User $admin, User $user) => test()->actingAs($admin)->putJson("/api/users/{$user->id}", ['status' => 'inactive'])->assertOk()],
    'admin deletes' => [fn (User $admin, User $user) => test()->actingAs($admin)->deleteJson("/api/users/{$user->id}")->assertOk()],
    'recovery link' => [fn (User $admin, User $user) => test()->postJson('/api/reset-password', [
        'email' => $user->email,
        'token' => Password::broker()->createToken($user),
        'password' => STRONG_PASSWORD,
        'password_confirmation' => STRONG_PASSWORD,
    ])->assertOk()],
    'direct model write (seeders, scripts)' => [fn (User $admin, User $user) => $user->update(['password' => STRONG_PASSWORD])],
]);

it('revokes the open invitation', function (Closure $change) {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $token = invitationTokenFor($user->email);

    $change($this->admin, $user);
    signOutInvitationActor();

    expect(UserInvitation::query()->sole()->revoked_at)->not->toBeNull();
    acceptInvitation($token)->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);
})->with('revoking changes');

it('revokes the invitation when the person changes the temporary password', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    // The admin sets a temporary password, then invites again: both coexist
    // until one of them is used.
    $this->actingAs($this->admin)->putJson("/api/users/{$user->id}", ['password' => STRONG_PASSWORD, 'password_confirmation' => STRONG_PASSWORD])->assertOk();
    Notification::fake();
    $this->postJson("/api/users/{$user->id}/invitation")->assertOk();
    signOutInvitationActor();
    $token = invitationTokenFor($user->email);

    $session = $this->postJson('/api/login', ['email' => $user->email, 'password' => STRONG_PASSWORD])->assertOk()->json('token');
    signOutInvitationActor();
    $this->withToken($session)->putJson('/api/me/password', ['password' => NEW_PASSWORD, 'password_confirmation' => NEW_PASSWORD])->assertOk();
    signOutInvitationActor();

    $this->withoutToken();
    acceptInvitation($token, 'OutraSenha789')->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);
    expect(Hash::check(NEW_PASSWORD, $user->fresh()->password))->toBeTrue();
});

it('revokes the invitation through the linked employee record', function (array $payload) {
    Notification::fake();
    enableInvitations();
    $this->seed(EmployeePositionSeeder::class);
    $user = inviteUser($this->admin, ['facility_id' => $this->admin->facility_id]);
    $token = invitationTokenFor($user->email);
    $employee = Employee::factory()->create(['facility_id' => $user->facility_id, 'user_id' => $user->id, 'email' => $user->email]);

    $this->actingAs($this->admin)->putJson("/api/employees/{$employee->id}", $payload)->assertOk();
    signOutInvitationActor();

    acceptInvitation($token)->assertUnprocessable()->assertJsonValidationErrors(['token' => INVITATION_GENERIC_ERROR]);
})->with([
    'new password on "access"' => [['access_enabled' => true, 'role' => 'caregiver', 'password' => STRONG_PASSWORD]],
    'new email' => [['email' => 'outra@example.com']],
    'access turned off' => [['access_enabled' => false]],
    'employee deactivated' => [['status' => 'inactive']],
]);

it('keeps the invitation when the user is saved without credential changes', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $token = invitationTokenFor($user->email);

    $this->actingAs($this->admin)->putJson("/api/users/{$user->id}", ['name' => 'Outro Nome', 'role' => 'nurse', 'password' => null])->assertOk();
    signOutInvitationActor();

    acceptInvitation($token)->assertOk();
});

// ---------------------------------------------------------------------------
// Resend and revoke: RBAC and facilities
// ---------------------------------------------------------------------------

it('forbids every other role from resending or revoking, in any facility', function (string $role) {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin);
    $sameFacility = User::factory()->withRole($role)->create(['facility_id' => $user->facility_id]);
    $otherFacility = User::factory()->withRole($role)->create();

    foreach ([$sameFacility, $otherFacility] as $actor) {
        $this->actingAs($actor)->postJson("/api/users/{$user->id}/invitation")->assertForbidden();
        $this->actingAs($actor)->deleteJson("/api/users/{$user->id}/invitation")->assertForbidden();
    }

    expect(UserInvitation::query()->count())->toBe(1)
        ->and(UserInvitation::query()->sole()->revoked_at)->toBeNull();
})->with(['nurse', 'head_nurse', 'caregiver', 'doctor', 'nutritionist', 'kitchen', 'familiar']);

it('requires a session to resend or revoke', function () {
    $user = User::factory()->withRole('caregiver')->create();

    $this->postJson("/api/users/{$user->id}/invitation")->assertUnauthorized();
    $this->deleteJson("/api/users/{$user->id}/invitation")->assertUnauthorized();
});

it('lets the admin resend and revoke in another facility, like editing', function () {
    Notification::fake();
    enableInvitations();
    $facilityB = Facility::factory()->create();
    $user = inviteUser($this->admin, ['facility_id' => $facilityB->id]);
    expect($user->facility_id)->toBe($facilityB->id)->and($this->admin->facility_id)->not->toBe($facilityB->id);

    $this->actingAs($this->admin)->postJson("/api/users/{$user->id}/invitation")
        ->assertOk()->assertJsonPath('data.invitation.status', UserInvitation::PENDING);
    expect(UserInvitation::query()->count())->toBe(2)
        ->and(UserInvitation::query()->whereNull('revoked_at')->count())->toBe(1);

    $this->deleteJson("/api/users/{$user->id}/invitation")
        ->assertOk()->assertJsonPath('data.invitation.status', UserInvitation::REVOKED);
    expect(UserInvitation::query()->whereNull('revoked_at')->count())->toBe(0);
});

it('refuses to resend to an account that already has a password, is inactive or with invitations off', function () {
    Notification::fake();
    enableInvitations();
    $withPassword = User::factory()->withRole('caregiver')->create(['password_changed_at' => now()]);
    $inactive = User::factory()->withRole('caregiver')->inactive()->create();
    $this->actingAs($this->admin);

    $this->postJson("/api/users/{$withPassword->id}/invitation")
        ->assertUnprocessable()->assertJsonValidationErrors(['invitation' => 'This user has already set a password.']);
    $this->postJson("/api/users/{$inactive->id}/invitation")
        ->assertUnprocessable()->assertJsonValidationErrors(['invitation' => 'Only an active user can be invited.']);

    $user = inviteUser($this->admin);
    config(['mail.default' => 'log']);
    $this->actingAs($this->admin)->postJson("/api/users/{$user->id}/invitation")
        ->assertUnprocessable()->assertJsonValidationErrors(['send_invitation' => UserInvitationService::DISABLED_MESSAGE]);

    expect(UserInvitation::query()->count())->toBe(1);
});

it('shows the invitation state to the admin and hides it once the password exists', function () {
    Notification::fake();
    enableInvitations();
    $user = inviteUser($this->admin, ['facility_id' => $this->admin->facility_id]);
    UserInvitation::query()->update(['send_failed_at' => now()]);

    $this->actingAs($this->admin)->getJson('/api/users')->assertOk()
        ->assertJsonPath('data.1.invitation.status', UserInvitation::SEND_FAILED)
        ->assertJsonMissingPath('data.1.invitation.token_hash');
    $this->getJson("/api/users/{$user->id}")->assertJsonPath('data.invitation.status', UserInvitation::SEND_FAILED);

    $this->travel(49)->hours();
    $this->getJson("/api/users/{$user->id}")->assertJsonPath('data.invitation.status', UserInvitation::EXPIRED);
    $this->travelBack();

    signOutInvitationActor();
    acceptInvitation(invitationTokenFor($user->email))->assertOk();
    $this->actingAs($this->admin)->getJson("/api/users/{$user->id}")->assertJsonPath('data.invitation', null);
});

// ---------------------------------------------------------------------------
// Queue, logs and failures: the token is never stored in clear text
// ---------------------------------------------------------------------------

it('pushes the invitation encrypted, with retries, to the transactional queue', function () {
    Queue::fake();
    enableInvitations();

    inviteUser($this->admin);

    Queue::assertPushed(SendQueuedNotifications::class, fn (SendQueuedNotifications $job) => $job->notification instanceof UserInvitationLink
        && $job->shouldBeEncrypted
        && $job->connection === 'transactional'
        && $job->tries === 3
        && $job->backoff() === [120, 600]);
});

it('queues the encrypted invitation and marks it sent', function () {
    enableInvitations();
    $logged = [];
    Log::listen(function (MessageLogged $message) use (&$logged) {
        $logged[] = $message->message.json_encode($message->context);
    });

    $user = inviteUser($this->admin);
    $this->assertDatabaseCount('jobs', 1);

    $payload = DB::table('jobs')->value('payload');
    $command = json_decode($payload, true, flags: JSON_THROW_ON_ERROR)['data']['command'];
    $serialized = decrypt($command);
    preg_match('/criar-senha#token=([A-Za-z0-9_-]{43})/', $serialized, $matches);
    $token = $matches[1];
    expect($payload)->not->toContain($token, 'criar-senha', $user->email)
        ->and(UserInvitation::query()->sole()->token_hash)->toBe(hash('sha256', $token));

    runInvitationWorker();
    $this->assertDatabaseCount('jobs', 0);
    expect(UserInvitation::query()->sole()->sent_at)->not->toBeNull()
        ->and(deliveredInvitations())->toHaveCount(1)
        ->and(deliveredInvitations()->first()->getOriginalMessage()->getTextBody())->toContain('https://client.example/criar-senha#token='.$token);

    acceptInvitation('wrong-token')->assertUnprocessable();
    acceptInvitation($token)->assertOk();

    foreach ($logged as $line) {
        expect($line)->not->toContain($token);
    }
});

it('does not deliver an invitation revoked while queued', function () {
    enableInvitations();
    $user = inviteUser($this->admin);

    $this->actingAs($this->admin)->deleteJson("/api/users/{$user->id}/invitation")->assertOk();
    runInvitationWorker();

    expect(deliveredInvitations())->toHaveCount(0)
        ->and(UserInvitation::query()->sole()->sent_at)->toBeNull();
});

it('marks the delivery failure after the retries without leaking the token', function (bool $failover) {
    enableInvitations();
    Exceptions::fake();
    Log::spy();
    Mail::extend('broken', fn () => new class extends AbstractTransport
    {
        protected function doSend(SentMessage $message): void
        {
            throw new TransportException('Provider diagnostics: '.$message->getOriginalMessage()->toString());
        }

        public function __toString(): string
        {
            return 'broken://';
        }
    });
    config([
        'mail.mailers.broken' => ['transport' => 'broken'],
        'mail.mailers.broken_failover' => ['transport' => 'failover', 'mailers' => ['broken']],
        'mail.default' => $failover ? 'broken_failover' : 'broken',
    ]);

    $user = inviteUser($this->admin);
    $command = json_decode(DB::table('jobs')->value('payload'), true)['data']['command'];
    preg_match('/criar-senha#token=([A-Za-z0-9_-]{43})/', decrypt($command), $matches);
    $token = $matches[1];

    runInvitationWorker();
    expect(UserInvitation::query()->sole()->send_failed_at)->toBeNull();
    $this->travel(121)->seconds();
    runInvitationWorker();
    $this->travel(601)->seconds();
    runInvitationWorker();

    $this->assertDatabaseCount('jobs', 0);
    $this->assertDatabaseCount('failed_jobs', 1);
    $failed = DB::table('failed_jobs')->first();
    expect($failed->payload.$failed->exception)->not->toContain($token, 'criar-senha')
        ->and(UserInvitation::query()->sole()->send_failed_at)->not->toBeNull()
        ->and(UserInvitation::query()->sole()->sent_at)->toBeNull();
    Exceptions::assertReported(fn (RuntimeException $exception) => $exception->getMessage() === 'User invitation delivery failed (Symfony\Component\Mailer\Exception\TransportException).');
    Exceptions::assertNotReported(fn (Throwable $exception) => str_contains($exception->getMessage(), $token));
    Log::shouldNotHaveReceived('error');

    // Resending works after the failure.
    $this->actingAs($this->admin)->postJson("/api/users/{$user->id}/invitation")->assertOk()
        ->assertJsonPath('data.invitation.status', UserInvitation::PENDING);
})->with(['direct transport' => [false], 'failover transport' => [true]]);

it('blocks a queued invitation when the worker mailer changes to a log transport', function (array $mailConfig) {
    enableInvitations();
    Exceptions::fake();
    inviteUser($this->admin);
    config($mailConfig);

    runInvitationWorker();
    $this->travel(121)->seconds();
    runInvitationWorker();
    $this->travel(601)->seconds();
    runInvitationWorker();

    $record = UserInvitation::query()->sole();
    expect($record->sent_at)->toBeNull()->and($record->send_failed_at)->not->toBeNull();
    $this->assertDatabaseCount('failed_jobs', 1);
    Exceptions::assertReported(fn (RuntimeException $exception) => $exception->getMessage() === 'User invitation delivery is disabled.');
})->with([
    'log directly' => [['mail.default' => 'log']],
    'log in nested failover' => [[
        'mail.default' => 'outer',
        'mail.mailers.outer' => ['transport' => 'roundrobin', 'mailers' => ['middle']],
        'mail.mailers.middle' => ['transport' => 'failover', 'mailers' => ['inner']],
        'mail.mailers.inner' => ['transport' => 'failover', 'mailers' => ['array', 'log']],
    ]],
]);

it('rolls the user back when the invitation cannot be queued', function () {
    enableInvitations();
    config(['queue.connections.transactional.table' => 'missing_jobs']);

    $this->actingAs($this->admin)->postJson('/api/users', invitationPayload())->assertServerError();

    $this->assertDatabaseMissing('users', ['email' => 'convidada@example.com']);
    $this->assertDatabaseCount('user_invitations', 0);
    $this->assertDatabaseCount('jobs', 0);
});

it('keeps invitations off without the web URL', function (?string $webUrl) {
    enableInvitations();
    config(['app.web_url' => $webUrl]);

    $this->actingAs($this->admin)->getJson('/api/me')->assertOk()
        ->assertJsonPath('data.features.invitations', false);
    $this->postJson('/api/users', invitationPayload())
        ->assertUnprocessable()->assertJsonValidationErrors('send_invitation');
    $this->assertDatabaseMissing('users', ['email' => 'convidada@example.com']);
})->with(['missing' => [null], 'blank' => ['  ']]);

function invitedEmployeePayload(array $overrides = []): array
{
    return [
        'name' => 'Funcionária Convidada',
        'email' => 'funcionaria@example.com',
        'cpf' => '52998224725',
        'birth_date' => '1990-05-10',
        'position_id' => EmployeePosition::factory()->create()->id,
        'status' => 'active',
        'access_enabled' => true,
        'role' => 'caregiver',
        'send_invitation' => true,
        ...$overrides,
    ];
}

it('invites the person when the employee access is created', function () {
    Notification::fake();
    enableInvitations();

    $this->actingAs($this->admin)->postJson('/api/employees', invitedEmployeePayload())->assertCreated();

    $user = User::query()->where('email', 'funcionaria@example.com')->sole();
    expect($user->password_must_change)->toBeFalse()
        ->and($user->password_changed_at)->toBeNull()
        ->and(UserInvitation::query()->sole()->user_id)->toBe($user->id)
        ->and(UserInvitation::query()->sole()->invited_by)->toBe($this->admin->id);
    Notification::assertSentOnDemand(UserInvitationLink::class);
});

it('lets the person invited by the employee record create a password and sign in without pending actions', function () {
    Notification::fake();
    enableInvitations();
    $this->actingAs($this->admin)->postJson('/api/employees', invitedEmployeePayload())->assertCreated();
    $url = null;
    Notification::assertSentOnDemand(UserInvitationLink::class, function (UserInvitationLink $notification, array $channels, object $notifiable) use (&$url) {
        $url = $notification->toMail($notifiable)->viewData['url'];

        return true;
    });
    signOutInvitationActor();

    acceptInvitation(Str::after($url, '#token='))->assertOk();

    $this->postJson('/api/login', ['email' => 'funcionaria@example.com', 'password' => NEW_PASSWORD])
        ->assertOk()->assertJsonPath('user.pending_actions', []);
});

it('invites when the access is added to an existing employee', function () {
    Notification::fake();
    enableInvitations();
    $employee = Employee::factory()->create(['facility_id' => $this->admin->facility_id, 'status' => 'active', 'user_id' => null]);

    $this->actingAs($this->admin)->putJson("/api/employees/{$employee->id}", [
        'access_enabled' => true, 'role' => 'nurse', 'send_invitation' => true,
    ])->assertOk();

    expect(UserInvitation::query()->sole()->user_id)->toBe($employee->refresh()->user_id)->not->toBeNull();
    Notification::assertSentOnDemandTimes(UserInvitationLink::class, 1);
});

it('refuses an employee invitation that would not be sent', function (array $overrides, string $field) {
    Notification::fake();
    enableInvitations();

    $this->actingAs($this->admin)->postJson('/api/employees', invitedEmployeePayload($overrides))
        ->assertUnprocessable()->assertJsonValidationErrors($field);

    $this->assertDatabaseMissing('employees', ['email' => 'funcionaria@example.com']);
    $this->assertDatabaseCount('user_invitations', 0);
    Notification::assertNothingSent();
})->with([
    'without access' => [['access_enabled' => false], 'send_invitation'],
    'inactive employee' => [['status' => 'inactive'], 'send_invitation'],
    'with a password' => [['password' => 'Uma frase longa 2026'], 'password'],
]);

it('refuses an employee invitation while invitations are off', function () {
    config(['auth.invitations.enabled' => false]);

    $this->actingAs($this->admin)->postJson('/api/employees', invitedEmployeePayload())
        ->assertUnprocessable()->assertJsonValidationErrors('send_invitation');
    $this->assertDatabaseMissing('employees', ['email' => 'funcionaria@example.com']);
});

it('lets only the admin invite through an employee record', function () {
    Notification::fake();
    enableInvitations();
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => Facility::factory()->create()->id]);

    $this->actingAs($nurse)->postJson('/api/employees', invitedEmployeePayload())->assertForbidden();

    $this->assertDatabaseCount('user_invitations', 0);
    Notification::assertNothingSent();
});

it('limits invitation acceptances', function () {
    foreach (range(1, 6) as $attempt) {
        acceptInvitation('unknown-token')->assertUnprocessable();
    }

    acceptInvitation('unknown-token')->assertTooManyRequests();
});

it('advertises invitation eligibility for a temporary password without invitation history', function () {
    Notification::fake();
    enableInvitations();
    $user = User::factory()->withRole('nurse')->mustChangePassword()->create([
        'facility_id' => $this->admin->facility_id,
    ]);

    $this->actingAs($this->admin)->getJson("/api/users/{$user->id}")
        ->assertOk()
        ->assertJsonPath('data.invitation', null)
        ->assertJsonPath('data.can_send_invitation', true);

    $this->postJson("/api/users/{$user->id}/invitation")
        ->assertOk()->assertJsonPath('data.invitation.status', UserInvitation::PENDING);

    $user->update(User::completedPasswordAttributes());
    $this->getJson("/api/users/{$user->id}")->assertOk()->assertJsonPath('data.can_send_invitation', false);
});
