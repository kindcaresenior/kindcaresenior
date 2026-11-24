<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The unique (medication_id, status) index allowed a single resolved alert per
 * medication, so resolving the alert of a second low-stock cycle failed.
 * Alert history needs many resolved rows; "one active alert per medication"
 * is enforced by CheckMedicationStockJob.
 *
 * The plain medication_id index is created first: on MySQL the composite
 * unique index backs the medication_id foreign key, which must keep an index.
 */
return new class extends Migration
{
    private const TABLE = 'medication_stock_alerts';

    private const UNIQUE = 'medication_stock_alerts_medication_id_status_unique';

    private const INDEX = 'medication_stock_alerts_medication_id_index';

    public function up(): void
    {
        if (! Schema::hasIndex(self::TABLE, self::INDEX)) {
            Schema::table(self::TABLE, fn (Blueprint $table) => $table->index('medication_id', self::INDEX));
        }

        if (Schema::hasIndex(self::TABLE, self::UNIQUE)) {
            Schema::table(self::TABLE, fn (Blueprint $table) => $table->dropUnique(self::UNIQUE));
        }
    }

    public function down(): void
    {
        // Restoring the unique index is only possible while no medication has
        // two alerts with the same status. Once that history exists, the old
        // constraint is left out instead of deleting alert rows; up() checks
        // the index before dropping it, so migrating again still works.
        $hasDuplicates = DB::table(self::TABLE)
            ->select('medication_id', 'status')
            ->groupBy('medication_id', 'status')
            ->havingRaw('COUNT(*) > 1')
            ->exists();

        if ($hasDuplicates) {
            return;
        }

        if (! Schema::hasIndex(self::TABLE, self::UNIQUE)) {
            Schema::table(self::TABLE, fn (Blueprint $table) => $table->unique(['medication_id', 'status'], self::UNIQUE));
        }

        if (Schema::hasIndex(self::TABLE, self::INDEX)) {
            Schema::table(self::TABLE, fn (Blueprint $table) => $table->dropIndex(self::INDEX));
        }
    }
};
