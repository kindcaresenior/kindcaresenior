<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\User;
use App\Models\UserInvitation;
use App\Notifications\Channels\InvitationMailManager;
use App\Notifications\UserInvitationLink;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use SensitiveParameter;

/**
 * E-mail invitations to create the first password (TASK-781c, D16).
 */
class UserInvitationService
{
    public const DISABLED_MESSAGE = 'Email invitations are not enabled.';

    public const INVALID_MESSAGE = 'This invitation link is invalid or has expired.';

    public function __construct(private readonly SessionService $sessions) {}

    /**
     * Effective state of the installation flag: with the log mailer the link
     * would be written to the log, so invitations stay off. A failover or
     * round-robin mailer that can fall back to the log counts as the log.
     * Without the web URL there is no link to send.
     */
    public static function enabled(): bool
    {
        return (bool) config('auth.invitations.enabled')
            && filled(config('app.web_url'))
            && InvitationMailManager::canSend((string) (config('mail.driver') ?? config('mail.default')));
    }

    /** Password for an invited account: random, never shown nor sent. */
    public static function unknownPassword(): string
    {
        return Str::password(64);
    }

    /**
     * Revokes the open invitation and queues a new one. Call it in the
     * transaction that created the user or holds the user's row lock.
     */
    public function issue(User $actor, User $user): UserInvitation
    {
        if (! self::enabled()) {
            throw ValidationException::withMessages(['send_invitation' => self::DISABLED_MESSAGE]);
        }

        UserInvitation::revokeOpenFor($user->id);

        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $hours = (int) config('auth.invitations.expire_hours');
        $invitation = UserInvitation::query()->create([
            'user_id' => $user->id,
            'invited_by' => $actor->id,
            'token_hash' => UserInvitation::hashToken($token),
            'expires_at' => now()->addHours($hours),
        ]);

        // The token goes after `#`: browsers never send it to a server.
        $url = rtrim((string) config('app.web_url'), '/').'/criar-senha#token='.$token;
        Notification::route('mail', $user->email)->notify(new UserInvitationLink($invitation->id, $url, $hours));

        return $invitation;
    }

    /** Replaces the invitation of an account that still awaits its first password. */
    public function resend(User $actor, User $user): User
    {
        return DB::transaction(function () use ($actor, $user) {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);

            if ($locked->status !== Status::Active) {
                throw ValidationException::withMessages(['invitation' => 'Only an active user can be invited.']);
            }

            if ($locked->password_changed_at !== null) {
                throw ValidationException::withMessages(['invitation' => 'This user has already set a password.']);
            }

            $this->issue($actor, $locked);

            return $locked;
        });
    }

    public function revoke(User $user): User
    {
        return DB::transaction(function () use ($user) {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            UserInvitation::revokeOpenFor($locked->id);

            return $locked;
        });
    }

    /**
     * Sets the first password of the invited account. Every failure gives the
     * same answer. Does not sign in.
     */
    public function accept(#[SensitiveParameter] string $token, #[SensitiveParameter] string $password): void
    {
        $hash = UserInvitation::hashToken($token);

        $accepted = DB::transaction(function () use ($hash, $password): bool {
            $userId = UserInvitation::query()->where('token_hash', $hash)->value('user_id');
            // Same lock as every other password write; deleted accounts are not found.
            $user = $userId === null ? null : User::query()->lockForUpdate()->find($userId);

            if ($user === null || $user->status !== Status::Active || $user->password_changed_at !== null) {
                return false;
            }

            // Single-use: only one request can consume the token.
            $consumed = UserInvitation::query()
                ->where('token_hash', $hash)
                ->where('user_id', $user->id)
                ->whereNull('accepted_at')
                ->whereNull('revoked_at')
                ->where('expires_at', '>', now())
                ->update(['accepted_at' => now(), 'updated_at' => now()]);

            if ($consumed !== 1) {
                return false;
            }

            $user->update(['password' => $password, ...User::completedPasswordAttributes()]);
            $this->sessions->endAfterPasswordChange($user, $user);

            return true;
        });

        if (! $accepted) {
            throw ValidationException::withMessages(['token' => self::INVALID_MESSAGE]);
        }
    }
}
