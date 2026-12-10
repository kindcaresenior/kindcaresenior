<?php

use App\Services\PrescriptionFrequencyCalculator;

beforeEach(function () {
    $this->calculator = new PrescriptionFrequencyCalculator;
});

it('generates three daily doses for an 8h interval', function () {
    expect($this->calculator->calculate(8, '08:00'))
        ->toBe(['08:00', '16:00', '00:00']);
});

it('generates a single daily dose for a 24h interval', function () {
    expect($this->calculator->calculate(24, '09:00'))
        ->toBe(['09:00']);
});

it('generates four daily doses for a 6h interval', function () {
    expect($this->calculator->calculate(6, '00:00'))
        ->toBe(['00:00', '06:00', '12:00', '18:00']);
});

it('generates six daily doses for a 4h interval wrapping midnight', function () {
    expect($this->calculator->calculate(4, '20:00'))
        ->toBe(['20:00', '00:00', '04:00', '08:00', '12:00', '16:00']);
});

it('generates two daily doses for a 12h interval', function () {
    expect($this->calculator->calculate(12, '07:30'))
        ->toBe(['07:30', '19:30']);
});

it('preserves minutes in the generated times', function () {
    expect($this->calculator->calculate(8, '06:30'))
        ->toBe(['06:30', '14:30', '22:30']);
});

it('generates a single daily anchor time for a 48h (alternate days) interval', function () {
    expect($this->calculator->calculate(48, '08:00'))
        ->toBe(['08:00']);
});

it('accepts the time with seconds, as MariaDB and MySQL return it', function () {
    expect($this->calculator->calculate(12, '08:30:00'))
        ->toBe(['08:30', '20:30']);
});
