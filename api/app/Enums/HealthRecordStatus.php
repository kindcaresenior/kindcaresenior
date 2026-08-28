<?php

namespace App\Enums;

enum HealthRecordStatus: string
{
    case Ativo = 'active';
    case Resolvido = 'resolved';
    case EmAcompanhamento = 'in_monitoring';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
