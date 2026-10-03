<?php

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\ThickeningLevel;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nutritional_prescriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->foreignId('resident_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dietitian_id')->constrained('users')->cascadeOnDelete();
            $table->enum('diet_type', DietType::values());
            $table->enum('route', AdministrationRoute::values())->default(AdministrationRoute::Oral->value);
            $table->enum('thickening_level', ThickeningLevel::values())->default(ThickeningLevel::None->value);
            $table->unsignedInteger('caloric_target_kcal')->nullable();
            $table->unsignedInteger('hydration_target_ml')->nullable();
            $table->dateTime('valid_from');
            $table->dateTime('valid_until')->nullable();
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nutritional_prescriptions');
    }
};
