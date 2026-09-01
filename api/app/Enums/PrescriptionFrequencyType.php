<?php

namespace App\Enums;

enum PrescriptionFrequencyType: string
{
    case Fixed = 'fixed';
    case Sos = 'sos';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
