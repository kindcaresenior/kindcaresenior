<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('medications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('active_ingredient')->nullable();
            $table->enum('form', ['oral', 'injetável', 'tópico', 'outro']);
            $table->decimal('stock_quantity', 10, 2);
            $table->string('stock_unit');
            $table->decimal('minimum_stock_threshold', 10, 2);
            $table->enum('status', ['ativo', 'descontinuado'])->default('ativo');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('medications');
    }
};
