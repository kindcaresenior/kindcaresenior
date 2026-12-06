<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The effective moment a resident left (discharge, external transfer or
 * death), in UTC. `discharge_date` becomes its day in the system time zone.
 * Exits recorded before this column stay without it (TASK-770).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->timestamp('discharged_at')->nullable()->after('discharge_date');
        });
    }

    public function down(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->dropColumn('discharged_at');
        });
    }
};
