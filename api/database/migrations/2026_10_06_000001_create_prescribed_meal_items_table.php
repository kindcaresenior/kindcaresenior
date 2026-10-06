<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prescribed_meal_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prescribed_meal_id')->constrained()->cascadeOnDelete();
            $table->string('item_description');
            $table->text('preparation_notes')->nullable();
            $table->boolean('is_substitution')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prescribed_meal_items');
    }
};
