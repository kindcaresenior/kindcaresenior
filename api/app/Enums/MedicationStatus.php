<?php

namespace App\Enums;

enum MedicationStatus: string
{
    case Ativo = 'active';
    case Descontinuado = 'discontinued';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
