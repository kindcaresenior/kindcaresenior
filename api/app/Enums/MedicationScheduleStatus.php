<?php

namespace App\Enums;

enum MedicationScheduleStatus: string
{
    case Pending = 'pending';
    case Administered = 'administered';
    case Late = 'late';
    case Cancelled = 'cancelled';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
