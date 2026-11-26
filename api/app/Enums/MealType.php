<?php

namespace App\Enums;

enum MealType: string
{
    case BREAKFAST = 'breakfast';
    case MORNING_SNACK = 'morning_snack';
    case LUNCH = 'lunch';
    case AFTERNOON_SNACK = 'afternoon_snack';
    case DINNER = 'dinner';
    case SUPPER = 'supper';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
