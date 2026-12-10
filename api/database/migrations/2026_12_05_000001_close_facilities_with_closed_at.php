<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A facility is closed with `closed_at` instead of a soft delete, so its
 * record and id stay reachable from the history. "Active" and "in use" are
 * derived from the active links, so the stored status goes away.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->refuseDeletedFacilitiesInUse();

        Schema::table('facilities', function (Blueprint $table) {
            $table->timestamp('closed_at')->nullable()->after('bed_capacity');
        });

        // A facility deleted before this change is closed from the same moment.
        DB::table('facilities')->whereNotNull('deleted_at')->update(['closed_at' => DB::raw('deleted_at')]);

        Schema::table('facilities', function (Blueprint $table) {
            $table->dropColumn(['status', 'deleted_at']);
        });
    }

    /**
     * A facility deleted before closing existed may still have active links.
     * It would become a closed facility in use, so the deploy stops until it
     * is regularized (or the database is recreated).
     */
    private function refuseDeletedFacilitiesInUse(): void
    {
        $active = fn (string $table, array $statuses) => fn ($query) => $query->select(DB::raw(1))
            ->from($table)
            ->whereColumn("{$table}.facility_id", 'facilities.id')
            ->whereNull("{$table}.deleted_at")
            ->whereIn("{$table}.status", $statuses);

        $inUse = DB::table('facilities')
            ->whereNotNull('deleted_at')
            ->where(fn ($query) => $query
                ->whereExists($active('residents', ['active', 'leave', 'hospitalized', 'pre_admission']))
                ->orWhereExists($active('employees', ['active']))
                ->orWhereExists($active('users', ['active'])))
            ->orderBy('id')
            ->get(['id', 'name']);

        if ($inUse->isNotEmpty()) {
            throw new RuntimeException(
                'Deleted facilities still have active residents, employees or users. '
                .'Regularize them or recreate the database before migrating: '
                .$inUse->map(fn ($facility) => "#{$facility->id} {$facility->name}")->implode(', ')
            );
        }
    }

    public function down(): void
    {
        Schema::table('facilities', function (Blueprint $table) {
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->softDeletes();
        });

        DB::table('facilities')->whereNotNull('closed_at')->update(['deleted_at' => DB::raw('closed_at')]);

        Schema::table('facilities', function (Blueprint $table) {
            $table->dropColumn('closed_at');
        });
    }
};
