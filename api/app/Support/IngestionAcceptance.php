<?php

namespace App\Support;

use App\Enums\IngestionStatus;

/**
 * Shared meal-acceptance weights (TASK-312).
 *
 * Extracted from NutritionDashboardService so the nutrition report and the
 * dashboard agree on the same scale. Behaviour is unchanged: unknown statuses
 * weigh 0, exactly as the original match did.
 */
final class IngestionAcceptance
{
    public static function weight(string $status): int
    {
        return match ($status) {
            IngestionStatus::FULL_100->value => 100,
            IngestionStatus::PARTIAL_75->value => 75,
            IngestionStatus::HALF_50->value => 50,
            IngestionStatus::MINIMAL_25->value => 25,
            IngestionStatus::REFUSED->value => 0,
            default => 0,
        };
    }
}
