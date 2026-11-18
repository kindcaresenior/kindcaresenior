<?php

namespace App\Enums;

enum EmergencyContactType: string
{
    case OnCallDoctor = 'on_call_doctor';
    case Ambulance = 'ambulance';
    case Hospital = 'hospital';
    case Family = 'family';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
