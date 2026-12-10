<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\User;
use App\Notifications\PasswordResetLink;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Timebox;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class PasswordRecoveryService
{
    public function __construct(private readonly Timebox $timebox) {}

    public function sendLink(string $email): void
    {
        $this->timebox->call(
            fn () => $this->issueLink($email),
            $this->responseDelay(),
        );
    }

    private function issueLink(string $email): void
    {
        $issuing = false;

        try {
            DB::transaction(function () use ($email, &$issuing) {
                $user = $this->lockUser($email);

                if ($user?->status !== Status::Active) {
                    return;
                }

                $issuing = true;
                $tokens = Password::broker()->getRepository();

                if ($tokens->recentlyCreatedToken($user)) {
                    return;
                }

                $webUrl = config('app.web_url');

                if (! is_string($webUrl) || trim($webUrl) === '') {
                    throw new RuntimeException('The password recovery web URL is missing.');
                }

                $token = $tokens->create($user);
                $query = http_build_query(['token' => $token, 'email' => $user->email], encoding_type: PHP_QUERY_RFC3986);
                $url = rtrim($webUrl, '/').'/redefinir-senha?'.$query;
                $expiresIn = (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire');

                Notification::route('mail', $user->email)->notify(new PasswordResetLink($url, $expiresIn));
            });
        } catch (Throwable $exception) {
            if (! $issuing) {
                throw $exception;
            }

            // Exception messages can contain database bindings or the notification payload.
            report(new RuntimeException('Password recovery link issuance failed ('.$exception::class.').'));
        }
    }

    public function reset(string $email, string $token, string $password): void
    {
        $this->timebox->call(function () use ($email, $token, $password) {
            DB::transaction(function () use ($email, $token, $password) {
                $user = $this->lockUser($email);
                $tokens = Password::broker()->getRepository();

                if ($user?->status !== Status::Active || ! $tokens->exists($user, $token)) {
                    throw ValidationException::withMessages(['token' => 'This password reset link is invalid or has expired.']);
                }

                $user->update([
                    'password' => $password,
                    ...User::completedPasswordAttributes(),
                ]);
                $tokens->delete($user);
                $user->tokens()->delete();
            });
        }, $this->responseDelay());
    }

    private function responseDelay(): int
    {
        return max(1000, (int) config('auth.password_recovery_min_response_ms')) * 1000;
    }

    private function lockUser(string $email): ?User
    {
        return User::query()->where('email', $email)->lockForUpdate()->first();
    }
}
