<?php

namespace App\Services;

use App\Enums\FacilityUnitType;
use App\Enums\ResidentStatus;
use App\Enums\Status;
use App\Http\Requests\FacilityRequest;
use App\Models\Facility;
use App\Models\Wing;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FacilityService
{
    public function list(array $filters = []): LengthAwarePaginator
    {
        return Facility::query()
            ->when(
                ($filters['search'] ?? '') !== '',
                fn (Builder $query) => $this->applySearch($query, (string) $filters['search']),
            )
            ->when($filters['state'] ?? null, fn (Builder $query, string $state) => $query->where('state', $state))
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->withCount([
                'residents as occupied_beds_count' => fn (Builder $query) => $query->whereIn('status', ResidentStatus::occupiesBed()),
                'employees as active_employees_count' => fn (Builder $query) => $query->where('status', Status::Active->value),
            ])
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
            'active' => $facilities->filter(fn (Facility $facility) => $facility->status === Status::Active)->count(),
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
            try {
                $facility->update(Arr::except($data, ['attach_wing_ids', 'detach_wing_ids']));
            } catch (UniqueConstraintViolationException) {
                $this->throwDuplicateCnpj();
            }
            $this->updateWings($facility, $data);

            return $facility->refresh();
        });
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

    public function delete(Facility $facility): void
    {
        $facility->delete();
    }
}
