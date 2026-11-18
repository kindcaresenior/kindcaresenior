<?php

namespace App\Enums;

enum SosPriority: int
{
    /** 1st to call. */
    case Immediate = 1;

    /** 2nd to call. */
    case Intermediate = 2;

    /** 3rd to call. */
    case Complementary = 3;

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
