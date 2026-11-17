<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('staff_shifts', function (Blueprint $table) {
            // Which week of the employee's cycle the block belongs to
            // (0-based). Always 0 for 1-week cycles, so existing rows stay valid.
            $table->unsignedTinyInteger('week_index')->default(0)->after('day_of_week');
        });
    }

    public function down(): void
    {
        Schema::table('staff_shifts', function (Blueprint $table) {
            $table->dropColumn('week_index');
        });
    }
};
