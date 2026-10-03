<?php

namespace App\Enums;

enum DietType: string
{
    case General = 'general';
    case Soft = 'soft';
    case Pureed = 'pureed';
    case Liquid = 'liquid';
    case Enteral = 'enteral';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function label(): string
    {
        return match ($this) {
            self::General => 'Dieta Geral',
            self::Soft => 'Dieta Pastosa',
            self::Pureed => 'Dieta Pura',
            self::Liquid => 'Dieta Líquida',
            self::Enteral => 'Dieta Enteral',
        };
    }
}
