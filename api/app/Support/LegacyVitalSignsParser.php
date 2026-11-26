<?php

namespace App\Support;

/**
 * Extracts vital signs from the legacy `[SINAIS_VITAIS]` block that the old
 * frontend wrote inside the free text of a nursing note.
 *
 * Only format errors are reported here; plausibility is checked by the caller
 * with VitalSignRules.
 */
final class LegacyVitalSignsParser
{
    private const BLOCK = '/\[SINAIS_VITAIS\](.*?)\[\/SINAIS_VITAIS\]/s';

    private const LABELS = [
        'pa' => 'blood_pressure',
        'fc' => 'heart_rate',
        'temp' => 'temperature',
        'spo2' => 'oxygen_saturation',
        'fr' => 'respiratory_rate',
        'glicemia' => 'blood_glucose',
    ];

    private const UNITS = [
        'blood_pressure' => 'mmhg',
        'heart_rate' => 'bpm',
        'temperature' => '(?:°\s*c|º\s*c|°|c)',
        'oxygen_saturation' => '%',
        'respiratory_rate' => '(?:rpm|irpm|ipm)',
        'blood_glucose' => '(?:mg\/dl|mg)',
    ];

    public static function hasBlock(string $note): bool
    {
        return preg_match(self::BLOCK, $note) === 1;
    }

    /**
     * @return array{values: array<string, int|float|null>, errors: list<string>}
     */
    public static function parse(string $note): array
    {
        $values = [];
        $errors = [];

        if (preg_match(self::BLOCK, $note, $match) !== 1) {
            return ['values' => $values, 'errors' => $errors];
        }

        foreach (preg_split('/\R/', $match[1]) as $line) {
            if (preg_match('/^\s*([\p{L}0-9]+)\s*:\s*(.*?)\s*$/u', $line, $parts) !== 1) {
                continue;
            }
            $label = self::LABELS[mb_strtolower($parts[1])] ?? null;
            $raw = $parts[2];
            if ($label === null || $raw === '') {
                continue;
            }

            if ($label === 'blood_pressure') {
                if (preg_match('/^(\d+)\s*[\/xX×]\s*(\d+)\s*(?:mmhg)?$/i', $raw, $pressure) !== 1) {
                    $errors[] = 'invalid_format:blood_pressure';

                    continue;
                }
                $values['systolic_pressure'] = (int) $pressure[1];
                $values['diastolic_pressure'] = (int) $pressure[2];

                continue;
            }

            $pattern = '/^(\d+(?:[.,]\d+)?)\s*(?:'.self::UNITS[$label].')?$/iu';
            if (preg_match($pattern, $raw, $number) !== 1) {
                $errors[] = 'invalid_format:'.$label;

                continue;
            }
            $number = (float) str_replace(',', '.', $number[1]);
            $values[$label] = floor($number) === $number && $label !== 'temperature' ? (int) $number : $number;
        }

        return ['values' => $values, 'errors' => $errors];
    }
}
