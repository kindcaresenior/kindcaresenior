<?php

use App\Enums\MealType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prescribed_meals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('nutritional_prescription_id')->constrained()->cascadeOnDelete();
            $table->enum('meal_type', MealType::values());
            $table->time('scheduled_time');
            $table->string('caregiver_instructions')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prescribed_meals');
    }
};
