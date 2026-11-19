<?php

use App\Rules\Cnpj;
use Illuminate\Support\Facades\Validator;

function cnpjFails(?string $value): bool
{
    return Validator::make(['cnpj' => $value], ['cnpj' => ['nullable', new Cnpj]])->fails();
}

it('validates the reference CNPJ cases', function (string $value, bool $valid) {
    expect(cnpjFails($value))->toBe(! $valid);
})->with([
    'numeric' => ['12.345.678/0001-95', true],
    'alphanumeric' => ['12.ABC.345/01DE-35', true],
    'lowercase alphanumeric' => ['12abc34501de35', true],
    'unmasked' => ['12345678000195', true],
    'wrong check digit' => ['12.345.678/0001-90', false],
    'repeated characters' => ['11.111.111/1111-11', false],
    'too short' => ['1234567800019', false],
    'punctuation only' => ['--', false],
]);

it('accepts a missing CNPJ but rejects a value with no alphanumeric characters', function () {
    expect(cnpjFails(null))->toBeFalse()
        ->and(cnpjFails('--'))->toBeTrue();

    // The validator skips empty strings; call the rule to check its own contract.
    $failed = false;
    (new Cnpj)->validate('cnpj', '', function () use (&$failed) {
        $failed = true;
    });
    expect($failed)->toBeTrue();
});
