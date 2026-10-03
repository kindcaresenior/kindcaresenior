<?php

namespace App\Enums;

enum ThickeningLevel: string
{
    case None = 'none';
    case Level1 = 'level_1';
    case Level2 = 'level_2';
    case Level3Honey = 'level_3_honey';
    case Level4Pudding = 'level_4_pudding';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function label(): string
    {
        return match ($this) {
            self::None => 'Sem Engrossamento',
            self::Level1 => 'Nível 1 (Líquido)',
            self::Level2 => 'Nível 2 (Líquido Leve)',
            self::Level3Honey => 'Nível 3 (Consistência de Mel)',
            self::Level4Pudding => 'Nível 4 (Consistência de Pudim)',
        };
    }
}
