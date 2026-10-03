<?php

namespace App\Enums;

enum DietType: string
{
    case General = 'general';
    case Soft = 'soft';
    case Pureed = 'pureed';
    case Liquid = 'liquid';
    case Enteral = 'enteral';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
