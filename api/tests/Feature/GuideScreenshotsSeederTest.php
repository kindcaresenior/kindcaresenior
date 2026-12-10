<?php

use App\Models\Facility;
use App\Models\User;
use Database\Seeders\GuideScreenshotsSeeder;

it('refuses any database other than the disposable one', function () {
    expect(fn () => $this->seed(GuideScreenshotsSeeder::class))
        ->toThrow(RuntimeException::class, 'only runs on the disposable database');

    expect(Facility::count())->toBe(0)->and(User::count())->toBe(0);
});
