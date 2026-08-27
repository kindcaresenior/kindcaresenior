<?php

namespace App\Enums;

enum PrescriptionRoute: string
{
    case Oral = 'oral';
    case Subcutaneous = 'subcutaneous';
    case Intramuscular = 'intramuscular';
    case Topical = 'topical';
    case Other = 'other';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
