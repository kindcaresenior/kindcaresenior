<?php

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Nurse = 'nurse';
    case Caregiver = 'caregiver';
    case Familiar = 'familiar';
    case Nutritionist = 'nutritionist';
    case Kitchen = 'kitchen';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /** Roles that work at the facility and can have a staff schedule (everyone but `familiar`). */
    public static function staffValues(): array
    {
        return array_values(array_diff(self::values(), [self::Familiar->value]));
    }
}
