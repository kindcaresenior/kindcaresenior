<?php

namespace App\Enums;

enum HealthRecordCategory: string
{
    case Diagnosis = 'diagnosis';
    case SurgeryHospitalization = 'surgery_hospitalization';
    case Exam = 'exam';
    case Other = 'other';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
