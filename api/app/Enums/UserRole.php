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
    case HeadNurse = 'head_nurse';
    case Doctor = 'doctor';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /** Roles that work at the facility and can have a staff schedule (everyone but `familiar` and `doctor`). */
    public static function staffValues(): array
    {
        return array_values(array_diff(self::values(), [self::Familiar->value, self::Doctor->value]));
    }

    public static function employeeAccessValues(): array
    {
        return [self::Nurse->value, self::HeadNurse->value, self::Caregiver->value, self::Nutritionist->value, self::Kitchen->value, self::Doctor->value];
    }

    /**
     * Roles a user receives when given `$role`: a head nurse is also a nurse,
     * so they keep every permission granted to nurses.
     *
     * @return list<string>
     */
    public static function rolesToAssign(string $role): array
    {
        return $role === self::HeadNurse->value
            ? [self::HeadNurse->value, self::Nurse->value]
            : [$role];
    }
}
