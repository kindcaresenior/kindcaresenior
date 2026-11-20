<?php

namespace App\Enums;

enum MedicationStatus: string
{
    case Active = 'active';
    case Discontinued = 'discontinued';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
