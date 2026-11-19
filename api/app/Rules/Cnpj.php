<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Rejects empty strings and strings containing only whitespace. Callers must
 * combine this rule with `nullable` or normalize the value before validating
 * when the field is optional.
 */
class Cnpj implements ValidationRule
{
    private const FIRST_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    private const SECOND_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    /** Keep in sync with the CNPJ normalization in FacilityRequest. */
    public static function normalize(string $value): string
    {
        return preg_replace('/[^A-Z0-9]/', '', strtoupper($value)) ?? '';
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null) {
            return;
        }

        $cnpj = self::normalize((string) $value);

        if ($cnpj === '' || strlen($cnpj) !== 14 || ! preg_match('/^[A-Z0-9]{12}\d{2}$/', $cnpj)
            || preg_match('/^(.)\1{13}$/', $cnpj)) {
            $fail('The :attribute must be a valid CNPJ.');

            return;
        }

        $base = substr($cnpj, 0, 12);
        $first = self::checkDigit($base, self::FIRST_WEIGHTS);

        if ((int) $cnpj[12] !== $first || (int) $cnpj[13] !== self::checkDigit($base.$first, self::SECOND_WEIGHTS)) {
            $fail('The :attribute must be a valid CNPJ.');
        }
    }

    /** @param list<int> $weights */
    private static function checkDigit(string $value, array $weights): int
    {
        $sum = 0;
        foreach ($weights as $index => $weight) {
            $sum += (ord($value[$index]) - 48) * $weight;
        }

        $remainder = $sum % 11;

        return $remainder < 2 ? 0 : 11 - $remainder;
    }
}
