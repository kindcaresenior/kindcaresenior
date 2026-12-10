<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class StrongPassword implements ValidationRule
{
    public const MIN_LENGTH = 8;

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $length = mb_strlen($value, 'UTF-8');
        $message = match (true) {
            $length < self::MIN_LENGTH => 'The password must be at least 8 characters.',
            $length > 64 => 'The password must not exceed 64 characters.',
            strlen($value) > 72 => 'The password must not exceed 72 bytes.',
            str_contains($value, "\0") => 'The password must not contain null characters.',
            isset(self::commonPasswords()[self::normalize($value)]) => 'This password is too common. Choose a memorable passphrase.',
            default => null,
        };

        if ($message !== null) {
            $fail($message);
        }
    }

    public static function normalize(string $password): string
    {
        return mb_strtolower(trim($password), 'UTF-8');
    }

    private static function commonPasswords(): array
    {
        static $passwords;

        return $passwords ??= array_fill_keys(
            file(resource_path('security/common-passwords.txt'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES),
            true,
        );
    }
}
