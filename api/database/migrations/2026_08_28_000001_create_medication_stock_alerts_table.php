<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('medication_stock_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('medication_id')->constrained()->cascadeOnDelete();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->dateTime('triggered_at');
            $table->dateTime('resolved_at')->nullable();
            $table->enum('status', ['active', 'resolved'])->default('active');
            $table->decimal('stock_at_trigger', 10, 2);
            $table->timestamps();

            $table->unique(['medication_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('medication_stock_alerts');
    }
};
