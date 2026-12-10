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
        Schema::create('terms_acceptances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('terms_revision');
            $table->string('locale', 10);
            $table->string('content_hash', 64);
            $table->timestamp('accepted_at');
            $table->string('ip_address')->nullable();
            $table->string('user_agent', 255)->nullable();
            // Immutable record of the acceptance: no updated_at, no edits.
            $table->timestamp('created_at');
            // Accepting the same revision again never duplicates the record.
            $table->unique(['user_id', 'terms_revision']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('terms_acceptances');
    }
};
