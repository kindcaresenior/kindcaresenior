<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('allergy_resident', function (Blueprint $table) {
            $table->id();
            $table->foreignId('resident_id')->constrained()->cascadeOnDelete();
            $table->foreignId('allergy_id')->constrained()->cascadeOnDelete();
            $table->enum('severity', ['leve', 'moderada', 'grave']);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['resident_id', 'allergy_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('allergy_resident');
    }
};
