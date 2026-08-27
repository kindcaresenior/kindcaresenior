<?php

namespace App\Enums;

enum MedicationForm: string
{
    case Oral = 'oral';
    case Injetavel = 'injetável';
    case Topico = 'tópico';
    case Outro = 'outro';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
