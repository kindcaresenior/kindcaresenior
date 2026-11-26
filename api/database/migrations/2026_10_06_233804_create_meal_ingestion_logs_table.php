<?php

use App\Enums\IngestionStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('meal_ingestion_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->foreignId('resident_id')->constrained()->cascadeOnDelete();
            $table->foreignId('prescribed_meal_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('logged_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->enum('ingestion_status', IngestionStatus::values());
            $table->text('notes')->nullable();
            $table->boolean('has_incident')->default(false);
            $table->string('incident_type')->nullable();
            $table->dateTime('recorded_at');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('meal_ingestion_logs');
    }
};
