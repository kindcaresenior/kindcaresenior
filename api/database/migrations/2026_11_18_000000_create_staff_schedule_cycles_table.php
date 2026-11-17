<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One row per employee whose schedule is not a plain 1-week pattern.
        // No row means a 1-week cycle (5x2, 6x1...).
        Schema::create('staff_schedule_cycles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained('facilities');
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            // Length of the repeating pattern, in weeks (1 or 2; 12x36 needs 2).
            $table->unsignedTinyInteger('cycle_weeks')->default(1);
            // Sunday that starts cycle week 0. Needed when cycle_weeks > 1.
            $table->date('anchor_date')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_schedule_cycles');
    }
};
