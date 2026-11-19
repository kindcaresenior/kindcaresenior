<?php

namespace App\Services;

use App\Enums\ResidentStatus;
use App\Enums\Status;
use App\Http\Requests\FacilityRequest;
use App\Models\Facility;
use App\Models\Wing;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FacilityService
{
    public function list(): LengthAwarePaginator
    {
        return Facility::query()->paginate();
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
