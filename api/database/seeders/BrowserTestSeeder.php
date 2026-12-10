<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\TermsService;
use Illuminate\Database\Seeder;
use RuntimeException;

class BrowserTestSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('BrowserTestSeeder requires a local or test environment.');
        }

        $this->call(DatabaseSeeder::class);

        User::role('admin')->sole()->update(User::completedPasswordAttributes());

        // Browser tests start inside the app, also once the Terms are final.
        User::query()->each(fn (User $user) => app(TermsService::class)->acceptCurrentFor($user));
    }
}
