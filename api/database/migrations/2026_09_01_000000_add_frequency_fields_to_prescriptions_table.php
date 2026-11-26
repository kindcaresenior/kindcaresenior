<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prescriptions', function (Blueprint $table) {
            $table->enum('frequency_type', ['fixed', 'sos'])->default('fixed')->after('route');
            $table->tinyInteger('interval_hours')->nullable()->after('frequency_type');
            $table->time('first_dose_time')->nullable()->after('interval_hours');
            $table->json('frequency_times')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('prescriptions', function (Blueprint $table) {
            $table->dropColumn(['frequency_type', 'interval_hours', 'first_dose_time']);
        });
    }
};
