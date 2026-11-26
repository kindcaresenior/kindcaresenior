<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->string('photo_url')->nullable()->after('care_status');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('photo_url')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->dropColumn('photo_url');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('photo_url');
        });
    }
};
