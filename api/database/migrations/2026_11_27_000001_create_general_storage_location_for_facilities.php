<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Data migration: facilities without any active, non-deleted storage location
 * get an "Armário Geral". Facilities that already have one are untouched.
 * Safe to re-run: after the first run every such facility has an active location.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Facilities were later closed with `closed_at` instead of a soft
        // delete; this migration can be re-run against either schema.
        $facilityIds = DB::table('facilities')
            ->when(Schema::hasColumn('facilities', 'deleted_at'), fn ($query) => $query->whereNull('deleted_at'))
            ->when(Schema::hasColumn('facilities', 'closed_at'), fn ($query) => $query->whereNull('closed_at'))
            ->whereNotExists(fn ($query) => $query->select(DB::raw(1))
                ->from('storage_locations')
                ->whereColumn('storage_locations.facility_id', 'facilities.id')
                ->where('storage_locations.is_active', true)
                ->whereNull('storage_locations.deleted_at'))
            ->pluck('id');

        foreach ($facilityIds as $facilityId) {
            // The unique (facility_id, code) index includes soft-deleted rows.
            // Compared without case: MySQL/MariaDB's default collation makes
            // GENERAL and general the same key in the unique index.
            $taken = DB::table('storage_locations')->where('facility_id', $facilityId)->pluck('code')
                ->map(fn ($code) => mb_strtolower((string) $code))->all();
            $code = 'general';
            for ($suffix = 2; in_array($code, $taken, true); $suffix++) {
                $code = 'general_'.$suffix;
            }

            DB::table('storage_locations')->insert([
                'facility_id' => $facilityId,
                'name' => 'Armário Geral',
                'code' => $code,
                'icon' => 'shelves',
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Data migration: nothing to revert.
    }
};
