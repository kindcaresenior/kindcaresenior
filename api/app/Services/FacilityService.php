<?php

namespace App\Services;

use App\Enums\FacilityUnitType;
use App\Enums\ResidentStatus;
use App\Enums\Status;
use App\Exceptions\FacilityInUse;
use App\Http\Requests\FacilityRequest;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\OnCallShift;
use App\Models\StaffScheduleCycle;
use App\Models\StaffShift;
use App\Models\StorageLocation;
use App\Models\Wing;
use Closure;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FacilityService
{
    public const CLOSED_MESSAGE = 'The facility is closed. Choose another one.';

    public function list(array $filters = []): LengthAwarePaginator
    {
        return Facility::query()
            ->operational()
            ->when(
                ($filters['search'] ?? '') !== '',
                fn (Builder $query) => $this->applySearch($query, (string) $filters['search']),
            )
            ->when($filters['state'] ?? null, fn (Builder $query, string $state) => $query->where('state', $state))
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $this->applyStatus($query, $status))
            ->withCount([
                'residents as occupied_beds_count' => fn (Builder $query) => $query->whereIn('status', ResidentStatus::occupiesBed()),
                'employees as active_employees_count' => fn (Builder $query) => $query->where('status', Status::Active->value),
            ])
            ->withExists(self::activeLinkExists())
            // Stable ordering: `name` is not unique, so without `id` the same
            // facility could repeat or vanish between pages.
            ->orderBy('name')
            ->orderBy('id')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();
    }

    /** Network-wide totals for the summary cards. */
    public function summary(): array
    {
        $facilities = Facility::query()
            ->operational()
            ->withExists(self::activeLinkExists())
            ->withCount([
                'residents as occupied_beds_count' => fn (Builder $query) => $query->whereIn('status', ResidentStatus::occupiesBed()),
                'employees as active_employees_count' => fn (Builder $query) => $query->where('status', Status::Active->value),
            ])
            ->get();

        // The network rate only counts facilities that declare a capacity.
        $withCapacity = $facilities->filter(fn (Facility $facility) => $facility->bed_capacity !== null);
        $capacity = (int) $withCapacity->sum('bed_capacity');

        return [
            'total' => $facilities->count(),
            'in_use' => $facilities->filter(fn (Facility $facility) => self::hasActiveLinks($facility))->count(),
            'headquarters' => $facilities->filter(fn (Facility $facility) => $facility->unit_type === FacilityUnitType::Headquarters)->count(),
            'branches' => $facilities->filter(fn (Facility $facility) => $facility->unit_type === FacilityUnitType::Branch)->count(),
            'bed_capacity' => $capacity,
            'occupied_beds' => (int) $facilities->sum('occupied_beds_count'),
            'occupancy_rate' => $capacity > 0
                ? round((int) $withCapacity->sum('occupied_beds_count') / $capacity, 3)
                : null,
            'active_employees' => (int) $facilities->sum('active_employees_count'),
        ];
    }

    /** Partial match on name, legal name, city or the unformatted CNPJ. */
    private function applySearch(Builder $query, string $search): void
    {
        $escaped = addcslashes($search, '%_\\');
        $cnpj = preg_replace('/[^A-Z0-9]/', '', strtoupper($search));

        $query->where(function (Builder $query) use ($escaped, $cnpj) {
            $query->where('name', 'like', "%{$escaped}%")
                ->orWhere('legal_name', 'like', "%{$escaped}%")
                ->orWhere('city', 'like', "%{$escaped}%");

            if ($cnpj !== '') {
                // Older records may still hold a formatted CNPJ, so compare
                // against the column without punctuation. `$cnpj` is A-Z0-9 only.
                $query->orWhereRaw(
                    "REPLACE(REPLACE(REPLACE(REPLACE(UPPER(cnpj), '.', ''), '/', ''), '-', ''), ' ', '') LIKE ?",
                    ["%{$cnpj}%"],
                );
            }
        });
    }

    public function create(array $data): Facility
    {
        return DB::transaction(function () use ($data) {
            try {
                $facility = Facility::create(Arr::except($data, ['attach_wing_ids', 'detach_wing_ids']));
            } catch (UniqueConstraintViolationException) {
                $this->throwDuplicateCnpj();
            }
            $this->updateWings($facility, $data);
            app(StorageLocationService::class)->createGeneral($facility);

            return $facility->refresh();
        });
    }

    public function update(Facility $facility, array $data): Facility
    {
        return DB::transaction(function () use ($facility, $data) {
            // A closed facility is read-only, including its CNPJ.
            $facility = Facility::query()->operational()->lockForUpdate()->findOrFail($facility->id);

            try {
                $facility->update(Arr::except($data, ['attach_wing_ids', 'detach_wing_ids']));
            } catch (UniqueConstraintViolationException) {
                $this->throwDuplicateCnpj();
            }
            $this->updateWings($facility, $data);

            return $facility->refresh();
        }, attempts: 3);
    }

    /** @return Collection<int, Wing> */
    public function wingOptions(?int $facilityId): Collection
    {
        return Wing::query()
            ->where(fn ($query) => $query->where(fn ($available) => $available
                ->whereNull('facility_id')->where('status', Status::Active->value))
                ->when($facilityId !== null, fn ($query) => $query->orWhere('facility_id', $facilityId)))
            ->withExists([
                'employees' => fn ($query) => $query->where('status', Status::Active->value),
                'residents' => fn ($query) => $query->whereIn('status', ResidentStatus::keepsWing()),
            ])
            ->orderBy('name')
            ->get();
    }

    private function updateWings(Facility $facility, array $data): void
    {
        $attach = array_map('intval', $data['attach_wing_ids'] ?? []);
        $detach = array_map('intval', $data['detach_wing_ids'] ?? []);
        $ids = array_merge($attach, $detach);
        if ($ids === []) {
            return;
        }

        $wings = Wing::query()->whereKey($ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        foreach ($attach as $id) {
            $wing = $wings->get($id);
            if ($wing === null || $wing->status !== Status::Active || $wing->facility_id !== null || $this->wingInUse($wing)) {
                throw ValidationException::withMessages(['attach_wing_ids' => 'A selected wing is no longer available.']);
            }
            $this->clearInactiveAssignments($wing);
            $wing->update(['facility_id' => $facility->id]);
        }
        foreach ($detach as $id) {
            $wing = $wings->get($id);
            if ($wing === null || (int) $wing->facility_id !== $facility->id || in_array($id, $attach, true)) {
                throw ValidationException::withMessages(['detach_wing_ids' => 'A selected wing cannot be unlinked.']);
            }
            if ($this->wingInUse($wing)) {
                throw ValidationException::withMessages(['detach_wing_ids' => 'A selected wing cannot be unlinked.']);
            }
            $this->clearInactiveAssignments($wing);
            $wing->update(['facility_id' => null]);
        }
    }

    private function wingInUse(Wing $wing): bool
    {
        // Soft-deleted records are ignored; use current reads after acquiring
        // the same wing lock as assignments.
        return $wing->employees()->where('status', Status::Active->value)->lockForUpdate()->first(['id']) !== null
            || $wing->residents()->whereIn('status', ResidentStatus::keepsWing())->lockForUpdate()->first(['id']) !== null;
    }

    /** Clear wing references that do not keep the wing (deleted, discharged or inactive). */
    private function clearInactiveAssignments(Wing $wing): void
    {
        $wing->employees()->withTrashed()
            ->where(fn ($query) => $query->whereNotNull('deleted_at')
                ->orWhere('status', '!=', Status::Active->value))
            ->update(['wing_id' => null]);

        $wing->residents()->withTrashed()
            ->where(fn ($query) => $query->whereNotNull('deleted_at')
                ->orWhereNotIn('status', ResidentStatus::keepsWing()))
            ->update(['wing_id' => null]);
    }

    private function throwDuplicateCnpj(): never
    {
        throw ValidationException::withMessages(['cnpj' => [FacilityRequest::duplicateCnpjMessage()]]);
    }

    /**
     * What the admin reviews before closing: the active links block it, the
     * rest is only a warning and stays with the closed facility.
     *
     * @return array{active_links: array<string, int>, warnings: array<string, int>}
     */
    public function closingReview(Facility $facility): array
    {
        return [
            'active_links' => Arr::map(
                self::activeLinks(),
                fn (Closure $active, string $relation) => $facility->{$relation}()->where($active)->count(),
            ),
            'warnings' => [
                'staff_shifts' => StaffShift::query()->where('facility_id', $facility->id)->count(),
                'on_call_shifts' => OnCallShift::query()->where('facility_id', $facility->id)->where('ends_at', '>', now())->count(),
                'schedule_cycles' => StaffScheduleCycle::query()->where('facility_id', $facility->id)->count(),
                'medications_in_stock' => Medication::query()->where('facility_id', $facility->id)->where('stock_quantity', '>', 0)->count(),
                'wings' => Wing::query()->where('facility_id', $facility->id)->count(),
                'storage_locations' => StorageLocation::query()->where('facility_id', $facility->id)->where('is_active', true)->count(),
            ],
        ];
    }

    /**
     * Closes the facility for good. Its record, id and history stay in the
     * database; nothing else is moved or deleted.
     *
     * @throws FacilityInUse
     */
    public function close(Facility $facility): Facility
    {
        return DB::transaction(function () use ($facility) {
            // Same row as lockForAssignment: a record cannot enter the facility
            // between this check and the closing. The review screen may be
            // stale, so the links are checked again here.
            $facility = Facility::query()->operational()->lockForUpdate()->findOrFail($facility->id);

            if ($this->isInUse($facility)) {
                throw new FacilityInUse;
            }

            $facility->forceFill(['closed_at' => now()])->save();

            return $facility;
        }, attempts: 3);
    }

    /**
     * Relations that keep a facility in use, with only their active records.
     *
     * @return array<string, Closure>
     */
    private static function activeLinks(): array
    {
        return [
            'residents' => fn (Builder $query) => $query->whereIn('status', ResidentStatus::keepsWing()),
            'employees' => fn (Builder $query) => $query->where('status', Status::Active->value),
            'users' => fn (Builder $query) => $query->where('status', Status::Active->value),
        ];
    }

    /** @return array<string, Closure> */
    private static function activeLinkExists(): array
    {
        return Arr::mapWithKeys(
            self::activeLinks(),
            fn (Closure $active, string $relation) => ["{$relation} as has_active_{$relation}" => $active],
        );
    }

    /** Reads the flags loaded by activeLinkExists(). */
    public static function hasActiveLinks(Facility $facility): bool
    {
        return (bool) ($facility->has_active_residents || $facility->has_active_employees || $facility->has_active_users);
    }

    /** Must run after locking the facility. */
    private function isInUse(Facility $facility): bool
    {
        foreach (self::activeLinks() as $relation => $active) {
            // Locking read: a plain one could use a snapshot older than the
            // facility lock and miss a record saved while waiting for it.
            if ($facility->{$relation}()->where($active)->sharedLock()->first(['id']) !== null) {
                return true;
            }
        }

        return false;
    }

    /** "Active" and "in use" come from the active links; there is no stored status. */
    private function applyStatus(Builder $query, string $status): void
    {
        $inUse = function (Builder $query) {
            foreach (self::activeLinks() as $relation => $active) {
                $query->orWhereHas($relation, $active);
            }
        };

        $status === 'in_use' ? $query->where($inUse) : $query->whereNot($inUse);
    }

    /**
     * Keep the facility from being closed until the record assigned to it is
     * saved. A closed facility receives no record, active or not. Must run
     * inside a transaction.
     */
    public static function lockForAssignment(?int $facilityId): void
    {
        if ($facilityId === null) {
            return;
        }

        $facility = Facility::query()->whereKey($facilityId)->sharedLock()->first(['id', 'closed_at']);
        if ($facility === null) {
            throw ValidationException::withMessages(['facility_id' => 'The selected facility id is invalid.']);
        }
        if ($facility->isClosed()) {
            throw ValidationException::withMessages(['facility_id' => self::CLOSED_MESSAGE]);
        }
    }
}
