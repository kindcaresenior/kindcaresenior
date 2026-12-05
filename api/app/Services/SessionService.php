<?php

namespace App\Services;

use App\Models\User;
use App\Support\SessionLifetime;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Password;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * The sessions of one account. A session is the access token of one login.
 */
class SessionService
{
    /** Returns the plain text token, which is not stored anywhere. */
    public function start(User $user, ?string $userAgent): string
    {
        $token = $user->createToken('web');

        // The header is free text from the client: drop invalid bytes, fit the column.
        $device = mb_substr(trim(mb_scrub((string) $userAgent)), 0, 255);
        $token->accessToken->forceFill(['user_agent' => $device === '' ? null : $device])->save();

        return $token->plainTextToken;
    }

    /**
     * Valid sessions, the current one first and then the most recently used.
     *
     * @return Collection<int, PersonalAccessToken>
     */
    public function active(User $user): Collection
    {
        $current = $user->currentAccessToken()->getKey();

        return $user->tokens()->get()
            ->reject(fn (PersonalAccessToken $token) => SessionLifetime::hasExpired($token))
            ->sortByDesc(fn (PersonalAccessToken $token) => [
                $token->getKey() === $current,
                $token->last_used_at ?? $token->created_at,
                $token->getKey(),
            ])
            ->values();
    }

    public function end(User $user, int $id): void
    {
        abort_if($id === $user->currentAccessToken()->getKey(), 422, 'Use logout to end the current session.');
        abort_if($user->tokens()->whereKey($id)->delete() === 0, 404, 'Resource not found.');
    }

    public function endOthers(User $user): void
    {
        $user->tokens()->whereKeyNot($user->currentAccessToken()->getKey())->delete();
    }

    /**
     * Ends what the old password gave access to: the sessions and any pending
     * reset link. The session that made the change stays when it belongs to the
     * same account. Call it in the transaction of the change, after saving the
     * password on a row read under lock: links are stored by address, and a
     * stale one would leave the link of the current address working. The link
     * of an address the account leaves is deleted by the User model.
     */
    public function endAfterPasswordChange(User $actor, User $user): void
    {
        Password::broker()->deleteToken($user);

        $current = $actor->is($user) ? $actor->currentAccessToken() : null;
        $user->tokens()
            ->when($current instanceof PersonalAccessToken, fn ($query) => $query->whereKeyNot($current->getKey()))
            ->delete();
    }
}
