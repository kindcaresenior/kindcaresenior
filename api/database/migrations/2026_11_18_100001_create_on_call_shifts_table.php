<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('on_call_shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained('facilities');
            $table->foreignId('emergency_contact_id')->constrained('emergency_contacts');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            // Facility local time (see `app.on_call_timezone`), not UTC.
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['facility_id', 'starts_at', 'ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('on_call_shifts');
    }
};
