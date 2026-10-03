<?php

namespace App\Enums;

enum AdministrationRoute: string
{
    case Oral = 'oral';
    case EnteralTube = 'enteral_tube';
    case NasogastricTube = 'nasogastric_tube';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
