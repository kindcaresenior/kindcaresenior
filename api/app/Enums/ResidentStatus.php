<?php

namespace App\Enums;

enum ResidentStatus: string
{
    case Active = 'active';
    case Discharged = 'discharged';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
