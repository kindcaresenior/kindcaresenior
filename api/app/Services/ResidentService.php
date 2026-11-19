<?php

namespace App\Services;

use App\Models\Resident;
use Illuminate\Support\Facades\DB;

class ResidentService
{
    public function create(array $data): Resident
    {
        return DB::transaction(function () use ($data) {
            if (isset($data['wing_id'])) {
                WingAssignment::validate(WingAssignment::lock((int) $data['wing_id']), $data['facility_id'], requiresActive: true);
            }

            return Resident::create($data);
        });
    }

    public function update(Resident $resident, array $data): Resident
    {
        return DB::transaction(function () use ($resident, $data) {
            if (isset($data['wing_id'])) {
                WingAssignment::validate(WingAssignment::lock((int) $data['wing_id']), $resident->facility_id);
            }
            $resident->update($data);

            return $resident;
        });
    }
}
