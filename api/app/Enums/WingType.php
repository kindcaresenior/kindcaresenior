<?php

namespace App\Enums;

enum WingType: string
{
    case Wing = 'wing';
    case CareStation = 'care_station';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
