<?php

namespace App\Enums;

enum IngestionStatus: string
{
    case FULL_100 = 'full_100';
    case PARTIAL_75 = 'partial_75';
    case HALF_50 = 'half_50';
    case MINIMAL_25 = 'minimal_25';
    case REFUSED = 'refused';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
