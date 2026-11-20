<?php

namespace App\Enums;

enum HealthRecordStatus: string
{
    case Active = 'active';
    case Resolved = 'resolved';
    case InMonitoring = 'in_monitoring';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
