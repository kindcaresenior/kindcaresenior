<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const FK = 'health_records_author_id_foreign';

    public function up(): void
    {
        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            return;
        }

        Schema::table('health_records', function (Blueprint $table) {
            try {
                $table->dropForeign(self::FK);
            } catch (Throwable $e) {
                // Foreign key may not exist yet (e.g. fresh databases created
                // via 000003 already use restrictOnDelete).
            }

            $table->foreign('author_id')->references('id')->on('users')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            return;
        }

        Schema::table('health_records', function (Blueprint $table) {
            try {
                $table->dropForeign(self::FK);
            } catch (Throwable $e) {
                // Foreign key may not exist yet (e.g. fresh databases created
                // via 000003 already use restrictOnDelete).
            }

            $table->foreign('author_id')->references('id')->on('users')->cascadeOnDelete();
        });
    }
};
