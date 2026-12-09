<?php

namespace Database\Seeders;

use App\Models\User;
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
    }
}
