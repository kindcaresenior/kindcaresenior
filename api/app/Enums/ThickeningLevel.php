<?php

namespace App\Enums;

enum ThickeningLevel: string
{
    case None = 'none';
    case Level1 = 'level_1';
    case Level2 = 'level_2';
    case Level3Honey = 'level_3_honey';
    case Level4Pudding = 'level_4_pudding';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
