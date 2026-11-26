<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();

            $table->foreignId('user_id')->nullable()->constrained('users');
            $table->foreignId('resident_id')->nullable()->constrained('residents');
            $table->string('model_type');
            $table->unsignedBigInteger('model_id')->nullable();
            $table->string('action');
            $table->string('ip_address')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->index(['resident_id', 'created_at']);
            $table->index(['model_type', 'model_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};
