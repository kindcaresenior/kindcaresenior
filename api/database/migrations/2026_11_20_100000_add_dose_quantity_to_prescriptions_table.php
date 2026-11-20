<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prescriptions', function (Blueprint $table) {
            // Amount of stock deducted per administered dose, in the
            // medication's stock unit. Null means "do not deduct stock".
            $table->decimal('dose_quantity', 10, 2)->nullable()->after('dosage');
        });
    }

    public function down(): void
    {
        Schema::table('prescriptions', function (Blueprint $table) {
            $table->dropColumn('dose_quantity');
        });
    }
};
