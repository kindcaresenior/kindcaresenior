<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hydration_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->foreignId('resident_id')->constrained()->cascadeOnDelete();
            $table->foreignId('logged_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('amount_ml');
            $table->dateTime('recorded_at');
            $table->timestamps();
            $table->softDeletes();
            $table->index(['facility_id', 'recorded_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hydration_logs');
    }
};
