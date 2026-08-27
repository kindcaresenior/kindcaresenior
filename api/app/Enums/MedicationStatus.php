<?php

namespace App\Enums;

enum MedicationStatus: string
{
    case Ativo = 'ativo';
    case Descontinuado = 'descontinuado';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
