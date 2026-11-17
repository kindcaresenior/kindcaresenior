<?php

namespace App\Support;

use App\Enums\ShiftBlockType;

/**
 * Overlap detection for weekly schedule blocks.
 *
 * Blocks are modelled on a circular week (Sunday 00:00 → next Sunday 00:00),
 * so an overnight block (end_time <= start_time, e.g. 19:00 → 07:00) runs into
 * the following day — and Saturday night runs into Sunday morning.
 *
 * Rules:
 * - paused blocks (`is_active = false`) never conflict;
 * - `break` blocks are checked only against other breaks (a break naturally
 *   sits inside a work block);
 * - `work` and `on_call` blocks are checked against each other.
 *
 * Each block is an array with `day_of_week`, `start_time` (`H:i` or `H:i:s`),
 * `end_time`, and optionally `block_type` (default `work`) and `is_active`
 * (default true).
 */
final class StaffShiftOverlap
{
    private const MINUTES_PER_DAY = 1440;

    private const MINUTES_PER_WEEK = 10080;

    /**
     * Whether `$candidate` conflicts with any block in `$others`.
     *
     * @param  array<string, mixed>  $candidate
     * @param  iterable<array<string, mixed>>  $others
     */
    public static function conflictsWithAny(array $candidate, iterable $others): bool
    {
        foreach ($others as $other) {
            if (self::overlaps($candidate, $other)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Indexes `[i, j]` of the first conflicting pair in `$blocks`, if any.
     *
     * @param  array<int, array<string, mixed>>  $blocks
     * @return array{0: int, 1: int}|null
     */
    public static function firstConflict(array $blocks): ?array
    {
        $blocks = array_values($blocks);

        for ($i = 0; $i < count($blocks); $i++) {
            for ($j = $i + 1; $j < count($blocks); $j++) {
                if (self::overlaps($blocks[$i], $blocks[$j])) {
                    return [$i, $j];
                }
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $a
     * @param  array<string, mixed>  $b
     */
    public static function overlaps(array $a, array $b): bool
    {
        if (! self::isActive($a) || ! self::isActive($b)) {
            return false;
        }

        if (self::isBreak($a) !== self::isBreak($b)) {
            return false;
        }

        [$aStart, $aEnd] = self::interval($a);
        [$bStart, $bEnd] = self::interval($b);

        // Compare on a circle: also try `b` shifted a week back and forward.
        foreach ([0, self::MINUTES_PER_WEEK, -self::MINUTES_PER_WEEK] as $shift) {
            if ($aStart < $bEnd + $shift && $bStart + $shift < $aEnd) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $block
     * @return array{0: int, 1: int} start and end, in minutes since Sunday 00:00
     */
    private static function interval(array $block): array
    {
        $start = self::minutes((string) $block['start_time']);
        $end = self::minutes((string) $block['end_time']);

        $length = $end > $start ? $end - $start : $end + self::MINUTES_PER_DAY - $start;
        $begin = ((int) $block['day_of_week']) * self::MINUTES_PER_DAY + $start;

        return [$begin, $begin + $length];
    }

    private static function minutes(string $time): int
    {
        [$hours, $minutes] = array_map('intval', explode(':', $time));

        return $hours * 60 + $minutes;
    }

    /** @param array<string, mixed> $block */
    private static function isActive(array $block): bool
    {
        return (bool) ($block['is_active'] ?? true);
    }

    /** @param array<string, mixed> $block */
    private static function isBreak(array $block): bool
    {
        $type = $block['block_type'] ?? ShiftBlockType::Work;

        return ($type instanceof ShiftBlockType ? $type->value : $type) === ShiftBlockType::Break->value;
    }
}
