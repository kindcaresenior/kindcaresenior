<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('storage_locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')
                ->constrained('facilities')
                ->cascadeOnDelete();
            $table->string('name');
            $table->string('code')->comment('e.g. cabinet_a1, fridge_01');
            $table->text('description')->nullable();
            $table->string('icon')->default('shelves')->comment('Material Symbols icon name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            // Each code is unique within a facility; the same code may exist
            // across different facilities.
            $table->unique(['facility_id', 'code']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('storage_locations');
    }
};
