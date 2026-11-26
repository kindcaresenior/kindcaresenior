<?php

namespace App\Enums;

enum MedicationForm: string
{
    case Oral = 'oral';
    case Injetavel = 'injectable';
    case Topico = 'topical';
    case Outro = 'other';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
