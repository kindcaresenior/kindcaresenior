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
        Schema::create('user_invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('invited_by')->nullable()->constrained('users')->nullOnDelete();
            // SHA-256 of the token: the token itself is only in the e-mail.
            $table->char('token_hash', 64)->unique();
            // dateTime: a NOT NULL timestamp gets ON UPDATE CURRENT_TIMESTAMP on servers
            // with explicit_defaults_for_timestamp=OFF, and sending would expire it.
            $table->dateTime('expires_at');
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('send_failed_at')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'accepted_at', 'revoked_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_invitations');
    }
};
