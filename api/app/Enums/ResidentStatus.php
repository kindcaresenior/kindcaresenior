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

    /** Residents with these statuses keep their wing assignment. */
    public static function keepsWing(): array
    {
        return [self::Active->value, self::Leave->value, self::Hospitalized->value, self::PreAdmission->value];
    }

    /**
     * Residents with these statuses left the facility for good: their
     * prescriptions are closed and they receive no new dose (TASK-770).
     */
    public static function exits(): array
    {
        return [self::Discharged->value, self::Transferred->value, self::Deceased->value];
    }

    public function isExit(): bool
    {
        return in_array($this->value, self::exits(), true);
    }

    /** Residents with these statuses occupy a bed. */
    public static function occupiesBed(): array
    {
        return [self::Active->value, self::Leave->value, self::Hospitalized->value];
    }
}
