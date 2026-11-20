<?php

namespace App\Support;

/**
 * Exact arithmetic for two-decimal quantities, using integer hundredths
 * (no float, no bcmath).
 */
final class DecimalQuantity
{
    /**
     * Convert a decimal string/number with up to two decimals ("15", "15.5",
     * "15.00") to an integer number of hundredths.
     */
    public static function toHundredths(string|int|float|null $value): int
    {
        if ($value === null || $value === '') {
            return 0;
        }

        $normalized = is_float($value) ? number_format($value, 2, '.', '') : (string) $value;
        $normalized = trim($normalized);

        $negative = str_starts_with($normalized, '-');
        $normalized = ltrim($normalized, '+-');

        [$whole, $fraction] = array_pad(explode('.', $normalized, 2), 2, '');
        $fraction = str_pad(substr($fraction, 0, 2), 2, '0');

        $hundredths = (int) (($whole === '' ? '0' : $whole).$fraction);

        return $negative ? -$hundredths : $hundredths;
    }

    /**
     * Convert integer hundredths back to a two-decimal string ("15.00").
     */
    public static function fromHundredths(int $hundredths): string
    {
        $negative = $hundredths < 0;
        $hundredths = abs($hundredths);

        $text = intdiv($hundredths, 100).'.'.str_pad((string) ($hundredths % 100), 2, '0', STR_PAD_LEFT);

        return $negative ? '-'.$text : $text;
    }

    /**
     * stock - dose, never below zero, as a two-decimal string.
     */
    public static function subtractFloorZero(string|int|float|null $stock, string|int|float|null $dose): string
    {
        return self::fromHundredths(max(0, self::toHundredths($stock) - self::toHundredths($dose)));
    }
}
