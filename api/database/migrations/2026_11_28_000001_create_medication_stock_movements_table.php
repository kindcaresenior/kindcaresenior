<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('medication_stock_movements', function (Blueprint $table) {
            $table->id();
            // Historical identifiers must survive removal of the referenced records.
            $table->unsignedBigInteger('facility_id');
            $table->unsignedBigInteger('medication_id');
            $table->string('medication_name');
            $table->string('medication_dosage')->nullable();
            $table->string('type', 32);
            $table->decimal('quantity_before', 10, 2);
            $table->decimal('quantity_change', 10, 2);
            $table->decimal('quantity_after', 10, 2);
            $table->decimal('requested_quantity', 10, 2)->nullable();
            $table->string('stock_unit');
            $table->string('previous_stock_unit')->nullable();
            $table->string('lot_number')->nullable();
            $table->date('expiration_date')->nullable();
            $table->unsignedBigInteger('storage_location_id')->nullable();
            $table->string('storage_location_name')->nullable();
            $table->unsignedBigInteger('medication_schedule_id')->nullable();
            $table->string('resident_name')->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('user_name')->nullable();
            $table->timestamp('created_at');

            $table->index(['facility_id', 'created_at'], 'stock_movements_facility_created_index');
            $table->index(['medication_id', 'created_at'], 'stock_movements_medication_created_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('medication_stock_movements');
    }
};
