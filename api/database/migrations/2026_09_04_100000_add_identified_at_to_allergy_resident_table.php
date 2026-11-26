<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('allergy_resident', function (Blueprint $table) {
            $table->date('identified_at')->nullable()->after('notes');
        });
    }

    public function down(): void
    {
        Schema::table('allergy_resident', function (Blueprint $table) {
            $table->dropColumn('identified_at');
        });
    }
};
