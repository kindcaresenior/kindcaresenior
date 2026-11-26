<?php

use App\Models\Facility;

// The suite runs on SQLite, which ignores column sizes; MySQL does not.
it('generates zip and phone values that fit their columns', function () {
    foreach (range(1, 200) as $_) {
        $attributes = Facility::factory()->make()->getAttributes();

        expect(strlen($attributes['zip']))->toBeLessThanOrEqual(9)
            ->and(strlen($attributes['phone']))->toBeLessThanOrEqual(20);
    }
});
