<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('facilities', function (Blueprint $table) {
            $table->enum('unit_type', ['headquarters', 'branch'])->nullable();
            $table->string('legal_name')->nullable();
            $table->string('health_license')->nullable();
            $table->string('tax_registration')->nullable();
            $table->string('address_complement')->nullable();
            $table->string('neighborhood')->nullable();
            $table->string('whatsapp', 20)->nullable();
            $table->string('technical_manager')->nullable();
            $table->unsignedSmallInteger('bed_capacity')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('facilities', function (Blueprint $table) {
            $table->dropColumn([
                'unit_type',
                'legal_name',
                'health_license',
                'tax_registration',
                'address_complement',
                'neighborhood',
                'whatsapp',
                'technical_manager',
                'bed_capacity',
            ]);
        });
    }
};
