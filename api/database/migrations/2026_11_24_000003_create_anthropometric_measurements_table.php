<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('anthropometric_measurements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('resident_id')->constrained()->restrictOnDelete();
            $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $table->dateTime('measured_at');
            $table->decimal('weight_kg', 4, 1);
            $table->decimal('height_cm', 4, 1);
            $table->decimal('bmi', 4, 1);
            $table->boolean('is_estimated')->default(false);
            $table->string('notes', 255)->nullable();
            $table->string('status')->default('valid');
            $table->dateTime('invalidated_at')->nullable();
            $table->foreignId('invalidated_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('invalidation_reason', 255)->nullable();
            $table->foreignId('replaces_id')->nullable()->constrained('anthropometric_measurements')->restrictOnDelete();
            $table->timestamps();

            $table->index(['resident_id', 'status', 'measured_at']);
        });
    }

    public function down(): void
    {
        // SQLite checks the self-referencing foreign key when dropping a populated table.
        Schema::withoutForeignKeyConstraints(fn () => Schema::dropIfExists('anthropometric_measurements'));
    }
};
