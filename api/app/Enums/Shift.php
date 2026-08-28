<?php

namespace App\Enums;

enum Shift: string
{
    case Morning = 'morning';
    case Afternoon = 'afternoon';
    case Night = 'night';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
