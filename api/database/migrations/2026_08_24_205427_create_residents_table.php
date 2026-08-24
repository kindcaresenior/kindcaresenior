<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('residents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained()->onUpdate('cascade')->onDelete('restrict');
            $table->string('name');
            $table->date('birth_date')->nullable();
            $table->string('cpf')->unique()->nullable();
            $table->date('admission_date');
            $table->date('discharge_date')->nullable();
            $table->string('room')->nullable();
            $table->enum('status', ['active', 'discharged'])->default('active');
            $table->string('emergency_contact_name')->nullable();
            $table->string('emergency_contact_phone')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('residents');
    }
};
