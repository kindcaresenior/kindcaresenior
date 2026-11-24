<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vital_signs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('resident_id')->constrained();
            $table->foreignId('nursing_note_id')->nullable()->unique()->constrained('nursing_notes');
            $table->foreignId('recorded_by')->nullable()->constrained('users');
            $table->dateTime('measured_at');
            $table->unsignedSmallInteger('systolic_pressure')->nullable();
            $table->unsignedSmallInteger('diastolic_pressure')->nullable();
            $table->unsignedSmallInteger('heart_rate')->nullable();
            $table->decimal('temperature', 4, 1)->nullable();
            $table->unsignedTinyInteger('oxygen_saturation')->nullable();
            $table->unsignedTinyInteger('respiratory_rate')->nullable();
            $table->unsignedSmallInteger('blood_glucose')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['resident_id', 'measured_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vital_signs');
    }
};
