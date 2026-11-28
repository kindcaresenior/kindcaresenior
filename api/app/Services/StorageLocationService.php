<?php

namespace App\Services;

use App\Events\RecordModified;
use App\Exceptions\StorageLocationConflict;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\StorageLocation;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class StorageLocationService
{
    public const GENERAL_NAME = 'Armário Geral';

    public const GENERAL_CODE = 'general';

    /** Creates the facility's default general location, picking a free code (the unique index includes soft-deleted rows). */
    public function createGeneral(Facility $facility): StorageLocation
    {
        $taken = StorageLocation::withTrashed()->where('facility_id', $facility->id)->pluck('code')->all();

        return StorageLocation::create([
            'facility_id' => $facility->id,
            'name' => self::GENERAL_NAME,
            'code' => self::freeGeneralCode($taken),
            'icon' => 'shelves',
            'is_active' => true,
        ]);
    }

    /**
     * First free code among general, general_2, general_3…, compared without
     * case: MySQL/MariaDB's default collation makes GENERAL and general the same
     * key in the unique (facility_id, code) index, which includes soft-deleted rows.
     *
     * @param  list<string>  $taken
     */
    public static function freeGeneralCode(array $taken): string
    {
        $taken = array_map(fn (string $code) => mb_strtolower($code), $taken);
        $code = self::GENERAL_CODE;
        for ($suffix = 2; in_array($code, $taken, true); $suffix++) {
            $code = self::GENERAL_CODE.'_'.$suffix;
        }

        return $code;
    }

    public function linkedMedicationsCount(StorageLocation $storageLocation): int
    {
        return Medication::query()
            ->where('facility_id', $storageLocation->facility_id)
            ->where('storage_location_id', $storageLocation->id)
            ->count();
    }

    /**
     * Single rule behind deactivating and deleting a location: it must be
     * empty and, when active, the facility must keep another active one.
     *
     * @throws StorageLocationConflict
     */
    public function assertCanRemove(StorageLocation $storageLocation): void
    {
        // Lock the facility's active locations for the rest of the transaction:
        // two removals at the same time cannot both see the other one as the
        // remaining active location (the facility must never end with none).
        StorageLocation::query()
            ->where('facility_id', $storageLocation->facility_id)
            ->where('is_active', true)
            ->lockForUpdate()
            ->pluck('id');

        $count = $this->linkedMedicationsCount($storageLocation);
        if ($count > 0) {
            throw StorageLocationConflict::hasMedications($count);
        }

        if ($storageLocation->is_active && ! $this->hasOtherActive($storageLocation)) {
            throw StorageLocationConflict::lastActive();
        }
    }

    public function update(StorageLocation $storageLocation, array $data): StorageLocation
    {
        // The `boolean` rule also accepts 0 and "0": any falsy value deactivates.
        return DB::transaction(function () use ($storageLocation, $data) {
            if ($storageLocation->is_active && array_key_exists('is_active', $data) && ! $data['is_active']) {
                $this->assertCanRemove($storageLocation);
            }

            $storageLocation->update($data);

            return $storageLocation;
        });
    }

    public function delete(StorageLocation $storageLocation): void
    {
        DB::transaction(function () use ($storageLocation) {
            $this->assertCanRemove($storageLocation);

            $storageLocation->delete();
        });
    }

    /**
     * Moves medications to the target location; balance, unit, lot and
     * expiration are untouched. Returns the moved medication ids.
     *
     * @param  list<int>|null  $medicationIds  null moves every linked medication
     * @return list<int>
     */
    public function reassign(StorageLocation $source, StorageLocation $target, ?array $medicationIds, User $user): array
    {
        return DB::transaction(function () use ($source, $target, $medicationIds, $user) {
            $query = Medication::query()
                ->where('facility_id', $source->facility_id)
                ->where('storage_location_id', $source->id)
                ->when($medicationIds !== null, fn ($query) => $query->whereIn('id', $medicationIds));

            // Locked rows still linked to the source: a medication moved
            // elsewhere meanwhile is neither moved again nor counted.
            $ids = $query->lockForUpdate()->pluck('id')->all();
            if ($ids === []) {
                return [];
            }

            Medication::query()
                ->whereIn('id', $ids)
                ->where('storage_location_id', $source->id)
                ->update(['storage_location_id' => $target->id]);

            foreach ($ids as $id) {
                DB::afterCommit(fn () => RecordModified::dispatch(Medication::class, $id, null, $user->id, 'update'));
            }

            return $ids;
        });
    }

    private function hasOtherActive(StorageLocation $storageLocation): bool
    {
        return StorageLocation::query()
            ->where('facility_id', $storageLocation->facility_id)
            ->where('is_active', true)
            ->whereKeyNot($storageLocation->id)
            ->exists();
    }
}
