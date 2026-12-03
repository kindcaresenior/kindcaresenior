<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * A session is the access token of one login. It ends when it stays idle for
 * too long or gets too old, whichever comes first (config/auth.php), or at the
 * token's own expiration date, when it has one.
 */
class SessionLifetime
{
    public static function hasExpired(PersonalAccessToken $token): bool
    {
        return ($token->expires_at?->isPast() ?? false)
            || $token->created_at->lt(self::oldestLogin())
            || ($token->last_used_at ?? $token->created_at)->lt(self::oldestUse());
    }

    /**
     * @return Builder<PersonalAccessToken>
     */
    public static function expiredTokens(): Builder
    {
        return PersonalAccessToken::query()->where(fn (Builder $query) => $query
            ->where('expires_at', '<', now())
            ->orWhere('created_at', '<', self::oldestLogin())
            ->orWhereRaw('COALESCE(last_used_at, created_at) < ?', [self::oldestUse()]));
    }

    private static function oldestLogin(): Carbon
    {
        return now()->subMinutes(config('auth.session_max_minutes'));
    }

    private static function oldestUse(): Carbon
    {
        return now()->subMinutes(config('auth.session_idle_minutes'));
    }
}
