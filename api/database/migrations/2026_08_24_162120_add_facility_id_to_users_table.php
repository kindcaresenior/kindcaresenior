<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('facility_id')
                ->nullable()
                ->after('remember_token')
                ->constrained('facilities')
                ->nullOnDelete();
            $table->enum('status', ['active', 'inactive'])->default('active')->after('facility_id');
            $table->softDeletes()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['facility_id']);
            $table->dropColumn(['facility_id', 'status']);
            $table->dropSoftDeletes();
        });
    }
};
