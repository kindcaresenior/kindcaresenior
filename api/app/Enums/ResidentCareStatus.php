<?php

namespace App\Enums;

enum ResidentCareStatus: string
{
    case Stable = 'stable';
    case UnderObservation = 'under_observation';
    case SpecialCare = 'special_care';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
