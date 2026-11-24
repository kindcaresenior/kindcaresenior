<?php

use App\Support\LegacyVitalSignsParser;

function legacyBlock(string $body): string
{
    return "[SINAIS_VITAIS]\n{$body}\n[/SINAIS_VITAIS]\nFree text.";
}

it('parses a full block', function () {
    $result = LegacyVitalSignsParser::parse(legacyBlock("PA: 120/80\nFC: 72\nTemp: 36.5\nSpO2: 98\nFR: 16\nGlicemia: 95"));

    expect($result['errors'])->toBe([])
        ->and($result['values'])->toBe([
            'systolic_pressure' => 120,
            'diastolic_pressure' => 80,
            'heart_rate' => 72,
            'temperature' => 36.5,
            'oxygen_saturation' => 98,
            'respiratory_rate' => 16,
            'blood_glucose' => 95,
        ]);
});

it('accepts x separator with spaces', function () {
    $result = LegacyVitalSignsParser::parse(legacyBlock('PA: 120 x 80'));

    expect($result['values'])->toBe(['systolic_pressure' => 120, 'diastolic_pressure' => 80]);
});

it('parses blood pressure in cmHg as is, without scaling', function () {
    $result = LegacyVitalSignsParser::parse(legacyBlock('PA: 12x8'));

    expect($result['values'])->toBe(['systolic_pressure' => 12, 'diastolic_pressure' => 8]);
});

it('normalizes decimal comma and glued units', function () {
    $result = LegacyVitalSignsParser::parse(legacyBlock("Temp: 36,5 °C\nSpO2: 98%\nFC: 72 bpm\nPA: 120/80 mmHg"));

    expect($result['errors'])->toBe([])
        ->and($result['values'])->toBe([
            'temperature' => 36.5,
            'oxygen_saturation' => 98,
            'heart_rate' => 72,
            'systolic_pressure' => 120,
            'diastolic_pressure' => 80,
        ]);
});

it('keeps an integer temperature as float', function () {
    expect(LegacyVitalSignsParser::parse(legacyBlock('Temp: 36'))['values'])->toBe(['temperature' => 36.0]);
});

it('ignores empty lines and reports malformed ones', function () {
    $result = LegacyVitalSignsParser::parse(legacyBlock("FC:\nPA: 12080\nSpO2: abc\nFR: 16"));

    expect($result['values'])->toBe(['respiratory_rate' => 16])
        ->and($result['errors'])->toBe(['invalid_format:blood_pressure', 'invalid_format:oxygen_saturation']);
});

it('returns nothing for an unclosed block or text without block', function () {
    expect(LegacyVitalSignsParser::parse("[SINAIS_VITAIS]\nFC: 72\nno end"))->toBe(['values' => [], 'errors' => []])
        ->and(LegacyVitalSignsParser::parse('Plain text'))->toBe(['values' => [], 'errors' => []])
        ->and(LegacyVitalSignsParser::hasBlock("[SINAIS_VITAIS]\nFC: 72"))->toBeFalse();
});
