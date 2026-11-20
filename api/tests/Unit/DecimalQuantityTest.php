<?php

use App\Support\DecimalQuantity;

it('converts decimal strings and numbers to hundredths', function (string|int|float|null $input, int $expected) {
    expect(DecimalQuantity::toHundredths($input))->toBe($expected);
})->with([
    ['15.00', 1500],
    ['0.01', 1],
    ['12.5', 1250],
    ['99999999.99', 9999999999],
    [15, 1500],
    [0.25, 25],
    ['0', 0],
    ['', 0],
    [null, 0],
]);

it('formats hundredths as a two-decimal string', function () {
    expect(DecimalQuantity::fromHundredths(1500))->toBe('15.00')
        ->and(DecimalQuantity::fromHundredths(1))->toBe('0.01')
        ->and(DecimalQuantity::fromHundredths(0))->toBe('0.00')
        ->and(DecimalQuantity::fromHundredths(9999999999))->toBe('99999999.99');
});

it('subtracts without going below zero and without float drift', function () {
    expect(DecimalQuantity::subtractFloorZero('500.00', '15.00'))->toBe('485.00')
        ->and(DecimalQuantity::subtractFloorZero('0.30', '0.10'))->toBe('0.20')
        ->and(DecimalQuantity::subtractFloorZero('3.00', '5.00'))->toBe('0.00')
        ->and(DecimalQuantity::subtractFloorZero('0.00', '1.00'))->toBe('0.00')
        ->and(DecimalQuantity::subtractFloorZero('10.00', null))->toBe('10.00');
});
