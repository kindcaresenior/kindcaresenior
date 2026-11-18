<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('emergency_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained('facilities');
            $table->string('type');
            $table->string('name');
            $table->string('crm')->nullable();
            $table->string('medical_specialty')->nullable();
            $table->string('phone', 20);
            $table->string('whatsapp', 20)->nullable();
            $table->boolean('same_as_phone')->default(false);
            // NULL means a general contact of the whole facility.
            $table->foreignId('resident_id')->nullable()->constrained('residents')->nullOnDelete();
            $table->unsignedTinyInteger('sos_priority');
            $table->string('email')->nullable();
            $table->text('response_time_notes')->nullable();
            $table->text('contract_notes')->nullable();
            $table->text('operational_notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['facility_id', 'type', 'sos_priority']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('emergency_contacts');
    }
};
