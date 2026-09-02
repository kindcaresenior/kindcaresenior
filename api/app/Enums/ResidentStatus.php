<?php

namespace App\Enums;

enum ResidentStatus: string
{
    case Active = 'active';
    case Leave = 'leave';
    case Hospitalized = 'hospitalized';
    case PreAdmission = 'pre_admission';
    case Discharged = 'discharged';
    case Transferred = 'transferred';
    case Deceased = 'deceased';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
