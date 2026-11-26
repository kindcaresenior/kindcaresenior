<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('medication_schedules', function (Blueprint $table) {
            // Snapshot of the prescription's dose_quantity when the dose was
            // created; administration deducts this value, not the prescription's.
            $table->decimal('dose_quantity', 10, 2)->nullable()->after('medication_id');
        });
    }

    public function down(): void
    {
        Schema::table('medication_schedules', function (Blueprint $table) {
            $table->dropColumn('dose_quantity');
        });
    }
};
