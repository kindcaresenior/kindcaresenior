<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $routes = [
        'oral',
        'ophthalmic',
        'subcutaneous',
        'intramuscular',
        'intravenous',
        'topical',
        'inhalation',
        'nasal',
        'intradermal',
        'sublingual',
        'buccal',
        'otic',
        'rectal',
        'vaginal',
        'transdermal',
        'other',
    ];

    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            Schema::table('prescriptions', function (Blueprint $table) {
                $table->enum('route', $this->routes)->change();
            });
        } else {
            $this->rebuildSqlite();
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            Schema::table('prescriptions', function (Blueprint $table) {
                $table->enum('route', [
                    'oral',
                    'subcutaneous',
                    'intramuscular',
                    'intravenous',
                    'topical',
                    'other',
                ])->change();
            });
        } else {
            $this->rebuildSqlite();
        }
    }

    private function rebuildSqlite(): void
    {
        $tmp = 'route_new';

        DB::statement('ALTER TABLE prescriptions ADD COLUMN '.$tmp.' TEXT');
        DB::statement('UPDATE prescriptions SET '.$tmp.' = route');
        DB::statement('ALTER TABLE prescriptions DROP COLUMN route');
        DB::statement('ALTER TABLE prescriptions RENAME COLUMN '.$tmp.' TO route');
    }
};
