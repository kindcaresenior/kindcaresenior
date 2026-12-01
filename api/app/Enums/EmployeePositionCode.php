<?php

namespace App\Enums;

// Stable area of a position, independent of its free-text name (TASK-750).
// A position without a code is unclassified; there is no "other" value.
enum EmployeePositionCode: string
{
    case Nurse = 'nurse';
    case Caregiver = 'caregiver';
    case Doctor = 'doctor';
    case Physiotherapist = 'physiotherapist';
    case Nutritionist = 'nutritionist';
    case Psychologist = 'psychologist';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
