<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            $this->alterMysql();
        } else {
            $this->rebuildSqlite();
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            $this->revertMysql();
        } else {
            $this->rebuildSqlite();
        }
    }

    private function alterMysql(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->enum('status', [
                'active',
                'leave',
                'hospitalized',
                'pre_admission',
                'discharged',
                'transferred',
                'deceased',
            ])->default('active')->change();
        });
    }

    private function revertMysql(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->enum('status', ['active', 'discharged'])->default('active')->change();
        });
    }

    private function rebuildSqlite(): void
    {
        $tmp = 'status_new';

        DB::statement('ALTER TABLE residents ADD COLUMN '.$tmp.' TEXT');
        DB::statement('UPDATE residents SET '.$tmp.' = status');
        DB::statement('ALTER TABLE residents DROP COLUMN status');
        DB::statement('ALTER TABLE residents RENAME COLUMN '.$tmp.' TO status');
    }
};
