<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('meal_ingestion_logs', function (Blueprint $table) {
            $table->index(['facility_id', 'recorded_at']);
        });
    }

    public function down(): void
    {
        Schema::table('meal_ingestion_logs', function (Blueprint $table) {
            $table->dropIndex(['facility_id', 'recorded_at']);
        });
    }
};
