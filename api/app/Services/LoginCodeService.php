<?php

namespace App\Services;

use App\Enums\Status;
use App\Exceptions\LoginCodeRejected;
use App\Models\User;
use App\Notifications\LoginCode;
use Closure;
use Illuminate\Cache\Lock;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
use RuntimeException;
use SensitiveParameter;
use Throwable;

/**
 * Login that also asks for an e-mailed code after a wrong password.
 *
 * The state lives in the cache, keyed by the account and the version of its
 * password: changing the password leaves the old state behind, with nothing to
 * clean up. An open login also belongs to the e-mail that received the code.
 *
 * Every operation on an account runs under the same cache lock, taken before any
 * database transaction. The lock expires, so that a crash does not block the
 * account, and a slow operation can outlive it. So no step relies on it to be
 * correct: each write is a single atomic cache operation that cannot undo a newer
 * one. The open login itself is a cache lock owned by its challenge, which only
 * that challenge can release.
 */
class LoginCodeService
{
    private const CODE_MINUTES = 10;

    private const MAX_CODE_ATTEMPTS = 5;

    private const SECONDS_BETWEEN_CODES = 60;

    /** Minutes the code stays required after the 1st, the 2nd and any later wrong password. */
    private const REQUIRED_MINUTES = [15, 45, 180];

    private const FAILURES_HOURS = 24;

    private const LOCK_SECONDS = 30;

    private const LOCK_WAIT_SECONDS = 5;

    /** A refusal takes at least this long, whether or not the password was right. */
    private const MIN_REFUSAL_MICROSECONDS = 500_000;

    public function __construct(
        private readonly SessionService $sessions,
        private readonly Timebox $timebox,
    ) {}

    /**
     * @return array{token: string, user: User}|array{challenge: string, expires_in: int}|null null when refused
     */
    public function login(#[SensitiveParameter] array $credentials, ?string $userAgent): ?array
    {
        return $this->timebox->dontReturnEarly()->call(function (Timebox $timebox) use ($credentials, $userAgent) {
            $id = User::query()->where('email', $credentials['email'])->value('id');
            $account = $id ?? hash('sha256', mb_strtolower($credentials['email']));

            $result = $this->locked($account, fn () => $this->checkPassword($id, $account, $credentials, $userAgent));

            if ($result !== null) {
                $timebox->returnEarly();
            }

            return $result;
        }, self::MIN_REFUSAL_MICROSECONDS);
    }

    /**
     * @return array{token: string, user: User}
     *
     * @throws LoginCodeRejected
     */
    public function complete(string $challenge, #[SensitiveParameter] string $code, ?string $userAgent): array
    {
        $id = $this->accountOf($challenge);

        if ($id === null || ! config('auth.login_code_enabled')) {
            throw new LoginCodeRejected(challengeEnded: true);
        }

        return $this->locked($id, function () use ($id, $challenge, $code, $userAgent) {
            $user = User::query()->find($id);
            $open = $user === null ? null : $this->openLogin($user, $challenge);

            if ($open === null || $user->status !== Status::Active) {
                throw new LoginCodeRejected(challengeEnded: true);
            }

            // Spent before the code is checked, so simultaneous guesses cannot share one.
            $attempt = $this->increment('login-code-attempts:'.$this->hash($challenge), self::CODE_MINUTES * 60);

            if ($attempt > self::MAX_CODE_ATTEMPTS) {
                throw new LoginCodeRejected(challengeEnded: true);
            }

            if (! Hash::check($code, $open['code'])) {
                $ended = $attempt === self::MAX_CODE_ATTEMPTS;

                if ($ended) {
                    $this->close($user, $challenge);
                }

                throw new LoginCodeRejected($ended);
            }

            // Single use: closed before the token exists.
            $login = $this->close($user, $challenge)
                ? $this->issueToken($user, $userAgent, $open['expires_at'])
                : null;

            return $login ?? throw new LoginCodeRejected(challengeEnded: true);
        });
    }

    public function cancel(string $challenge): void
    {
        $id = $this->accountOf($challenge);

        if ($id === null) {
            return;
        }

        $this->locked($id, function () use ($id, $challenge) {
            $user = User::query()->find($id);

            if ($user !== null) {
                $this->close($user, $challenge);
            }
        });
    }

    private function checkPassword(?int $id, int|string $account, #[SensitiveParameter] array $credentials, ?string $userAgent): ?array
    {
        $guard = Auth::guard('web');
        $valid = $guard->validate($credentials);
        // The record whose password was checked. Reading it again could bring a
        // newer password and give this login the version of that one.
        $user = $guard->getLastAttempted();

        // The e-mail changed hands since the lock was chosen.
        if ($user?->id !== $id) {
            return null;
        }

        $state = $this->stateKey($account, $user);

        if (! $valid) {
            $this->recordFailure($state);

            return null;
        }

        if ($user->status !== Status::Active || $this->slot($user, '')->isLocked()) {
            return null;
        }

        return $this->codeRequired($state)
            ? $this->openChallenge($user)
            : $this->issueToken($user, $userAgent);
    }

    /** One key per duration: a late write cannot shorten a longer requirement. */
    private function recordFailure(string $state): void
    {
        $failures = $this->failuresKey($state);
        $count = $this->increment($failures, self::FAILURES_HOURS * 3600);
        $minutes = self::REQUIRED_MINUTES[min($count, count(self::REQUIRED_MINUTES)) - 1];

        Cache::touch($failures, self::FAILURES_HOURS * 3600);
        Cache::put("$failures:$minutes", true, $minutes * 60);
    }

    private function codeRequired(string $state): bool
    {
        $failures = $this->failuresKey($state);

        return collect(self::REQUIRED_MINUTES)->contains(fn (int $minutes) => Cache::has("$failures:$minutes"));
    }

    /** A complete login changes this key, which starts the count again in a single write. */
    private function failuresKey(string $state): string
    {
        return "$state:failures:".Cache::get("$state:last-login", 'none');
    }

    /**
     * @return array{challenge: string, expires_in: int}|null null when a login is open or a code was just sent
     */
    private function openChallenge(User $user): ?array
    {
        $challenge = Crypt::encryptString($user->id.'|'.Str::random(40));
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        $open = ['code' => Hash::make($code), 'expires_at' => now()->addMinutes(self::CODE_MINUTES)->getTimestamp()];
        $recentlySent = Cache::lock($this->codeKey($user).':sent', self::SECONDS_BETWEEN_CODES, $this->hash($challenge));

        if (! $recentlySent->get() || ! $this->slot($user, $challenge)->get()) {
            return null;
        }

        try {
            Cache::put($this->challengeKey($challenge), $open, self::CODE_MINUTES * 60);
            Notification::route('mail', $user->email)->notify(new LoginCode($code, self::CODE_MINUTES));
        } catch (Throwable $exception) {
            $this->close($user, $challenge);
            $recentlySent->release();
            // Exception messages can contain database bindings or the notification payload.
            report(new RuntimeException('Login code could not be queued ('.$exception::class.').'));
            abort(503, 'The login code could not be sent.');
        }

        return ['challenge' => $challenge, 'expires_in' => self::CODE_MINUTES * 60];
    }

    /**
     * Creates the token only if the account is still active and still has the
     * password and the e-mail that were checked, and the code, if any, is still
     * in time. Password changes lock the same row, so one that comes later finds
     * the token and revokes it.
     *
     * @return array{token: string, user: User}|null
     */
    private function issueToken(User $checked, ?string $userAgent, ?int $codeExpiresAt = null): ?array
    {
        return DB::transaction(function () use ($checked, $userAgent, $codeExpiresAt) {
            $user = User::query()->lockForUpdate()->find($checked->id);

            if ($user?->status !== Status::Active
                || $this->codeKey($user) !== $this->codeKey($checked)
                || ($codeExpiresAt !== null && $codeExpiresAt <= now()->getTimestamp())) {
                return null;
            }

            // Before the token: a mistake made after this login must keep counting.
            // Kept longer than the mistakes it leaves behind.
            Cache::put($this->stateKey($user->id, $user).':last-login', Str::random(16), self::FAILURES_HOURS * 2 * 3600);

            return ['token' => $this->sessions->start($user, $userAgent), 'user' => $user];
        });
    }

    /**
     * @return array{code: string, expires_at: int}|null null when the challenge is not the open one
     */
    private function openLogin(User $user, string $challenge): ?array
    {
        return $this->slot($user, $challenge)->isOwnedByCurrentProcess()
            ? Cache::get($this->challengeKey($challenge))
            : null;
    }

    /**
     * True only once, and only while this challenge is the open one. The release
     * alone is not enough: the database driver also returns true on a deadlock.
     */
    private function close(User $user, string $challenge): bool
    {
        return $this->slot($user, $challenge)->release()
            && Cache::add($this->challengeKey($challenge).':closed', true, self::CODE_MINUTES * 60);
    }

    /** The single open login of the account, owned by its challenge. */
    private function slot(User $user, string $challenge): Lock
    {
        return Cache::lock($this->codeKey($user).':open', self::CODE_MINUTES * 60, $this->hash($challenge));
    }

    /** Not RateLimiter::hit(), which can restart the count when the first hits coincide. */
    private function increment(string $key, int $seconds): int
    {
        Cache::add($key, 0, $seconds);

        // Without a counter, act as if the limit had been reached.
        return Cache::increment($key) ?: PHP_INT_MAX;
    }

    private function challengeKey(string $challenge): string
    {
        return 'login-code-challenge:'.$this->hash($challenge);
    }

    private function hash(string $challenge): string
    {
        return hash('sha256', $challenge);
    }

    private function accountOf(string $challenge): ?int
    {
        try {
            return (int) Crypt::decryptString($challenge);
        } catch (DecryptException) {
            return null;
        }
    }

    private function stateKey(int|string $account, ?User $user): string
    {
        return "login-code:$account".($user === null ? '' : ':'.hash('sha256', $user->password));
    }

    /** A new e-mail leaves the open login behind, but not the mistakes. */
    private function codeKey(User $user): string
    {
        return $this->stateKey($user->id, $user).':'.hash('sha256', $user->email.'|'.$user->email_version);
    }

    private function locked(int|string $account, Closure $callback): mixed
    {
        try {
            return Cache::lock("login-code:$account:lock", self::LOCK_SECONDS)->block(self::LOCK_WAIT_SECONDS, $callback);
        } catch (LockTimeoutException) {
            abort(429, 'Too Many Attempts.');
        }
    }
}
