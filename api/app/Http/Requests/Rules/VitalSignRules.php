<?php

namespace App\Http\Requests\Rules;

use Illuminate\Support\Fluent;
use Illuminate\Validation\Rule;

/**
 * Plausibility limits (typo guards, not clinical thresholds) for vital signs.
 * Shared by the nursing note requests and the legacy importer.
 */
final class VitalSignRules
{
    public const SYSTOLIC_MIN = 40;

    public const SYSTOLIC_MAX = 300;

    public const DIASTOLIC_MIN = 20;

    public const DIASTOLIC_MAX = 200;

    public const HEART_RATE_MIN = 20;

    public const HEART_RATE_MAX = 250;

    public const TEMPERATURE_MIN = 30;

    public const TEMPERATURE_MAX = 45;

    public const OXYGEN_SATURATION_MIN = 50;

    public const OXYGEN_SATURATION_MAX = 100;

    public const RESPIRATORY_RATE_MIN = 4;

    public const RESPIRATORY_RATE_MAX = 80;

    public const BLOOD_GLUCOSE_MIN = 10;

    public const BLOOD_GLUCOSE_MAX = 1500;

    public const FIELDS = [
        'systolic_pressure',
        'diastolic_pressure',
        'heart_rate',
        'temperature',
        'oxygen_saturation',
        'respiratory_rate',
        'blood_glucose',
    ];

    /**
     * Rules for the nested `vital_signs` object, keyed by dotted path.
     *
     * @return array<string, array<int, mixed>>
     */
    public static function rules(string $prefix = 'vital_signs'): array
    {
        $systolic = $prefix.'.systolic_pressure';
        $diastolic = $prefix.'.diastolic_pressure';

        return [
            $prefix => ['sometimes', 'nullable', 'array'],
            $systolic => ['nullable', 'integer', 'between:'.self::SYSTOLIC_MIN.','.self::SYSTOLIC_MAX, 'required_with:'.$diastolic],
            $diastolic => [
                'nullable', 'integer', 'between:'.self::DIASTOLIC_MIN.','.self::DIASTOLIC_MAX, 'required_with:'.$systolic,
                // Compare only when the systolic value is present: otherwise `lt`
                // fails against null and duplicates the `required_with` error.
                Rule::when(fn (Fluent $input) => is_numeric($input->get($systolic)), ['lt:'.$systolic]),
            ],
            $prefix.'.heart_rate' => ['nullable', 'integer', 'between:'.self::HEART_RATE_MIN.','.self::HEART_RATE_MAX],
            $prefix.'.temperature' => ['nullable', 'numeric', 'decimal:0,1', 'between:'.self::TEMPERATURE_MIN.','.self::TEMPERATURE_MAX],
            $prefix.'.oxygen_saturation' => ['nullable', 'integer', 'between:'.self::OXYGEN_SATURATION_MIN.','.self::OXYGEN_SATURATION_MAX],
            $prefix.'.respiratory_rate' => ['nullable', 'integer', 'between:'.self::RESPIRATORY_RATE_MIN.','.self::RESPIRATORY_RATE_MAX],
            $prefix.'.blood_glucose' => ['nullable', 'integer', 'between:'.self::BLOOD_GLUCOSE_MIN.','.self::BLOOD_GLUCOSE_MAX],
        ];
    }
}
