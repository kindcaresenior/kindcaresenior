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

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrador',
            self::Nurse => 'Enfermeiro',
            self::Caregiver => 'Cuidador',
            self::Familiar => 'Familiar',
            self::Nutritionist => 'Nutricionista',
            self::Kitchen => 'Cozinha',
        };
    }
}
