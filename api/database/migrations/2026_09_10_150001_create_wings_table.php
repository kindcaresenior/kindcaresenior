<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')
                ->nullable()
                ->constrained('facilities')
                ->nullOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('floor')->nullable();
            $table->enum('type', ['wing', 'care_station'])->default('wing');
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wings');
    }
};
