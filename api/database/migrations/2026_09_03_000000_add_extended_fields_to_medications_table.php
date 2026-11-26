<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('medications', function (Blueprint $table) {
            $table->string('dosage')->nullable()->after('form');
            $table->string('storage_conditions')->nullable()->after('minimum_stock_threshold');
            $table->string('lot_number')->nullable()->after('storage_conditions');
            $table->date('expiration_date')->nullable()->after('lot_number');
            $table->string('prescription_type')->nullable()->after('expiration_date');
            $table->text('instructions')->nullable()->after('prescription_type');
        });
    }

    public function down(): void
    {
        Schema::table('medications', function (Blueprint $table) {
            $table->dropColumn([
                'dosage',
                'storage_conditions',
                'lot_number',
                'expiration_date',
                'prescription_type',
                'instructions',
            ]);
        });
    }
};
