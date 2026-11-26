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
            $this->rebuildSqlite(true);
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
        DB::table('residents')
            ->whereNotIn('status', ['active', 'discharged'])
            ->update(['status' => 'active']);

        Schema::table('residents', function (Blueprint $table) {
            $table->enum('status', ['active', 'discharged'])->default('active')->change();
        });
    }

    private function rebuildSqlite(bool $isDown = false): void
    {
        if ($isDown) {
            DB::table('residents')
                ->whereNotIn('status', ['active', 'discharged'])
                ->update(['status' => 'active']);
        }

        $tmp = 'status_new';

        DB::statement('ALTER TABLE residents ADD COLUMN '.$tmp.' TEXT');
        DB::statement('UPDATE residents SET '.$tmp.' = status');
        DB::statement('ALTER TABLE residents DROP COLUMN status');
        DB::statement('ALTER TABLE residents RENAME COLUMN '.$tmp.' TO status');
    }
};
