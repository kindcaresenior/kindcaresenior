<?php

namespace App\Services;

use App\Models\Facility;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class FacilityService
{
    public function list(): LengthAwarePaginator
    {
        return Facility::query()->paginate();
    }

    public function create(array $data): Facility
    {
        $facility = Facility::create($data);

        return $facility->refresh();
    }

    public function update(Facility $facility, array $data): Facility
    {
        $facility->update($data);

        return $facility->refresh();
    }

    public function delete(Facility $facility): void
    {
        $facility->delete();
    }
}
