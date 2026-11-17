<?php

namespace App\Enums;

enum ShiftBlockType: string
{
    case Work = 'work';
    case Break = 'break';
    case OnCall = 'on_call';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
