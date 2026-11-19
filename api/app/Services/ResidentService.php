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
        }, attempts: 3);
    }

    public function update(Resident $resident, array $data): Resident
    {
        return DB::transaction(function () use ($resident, $data) {
            // The final facility is the reloaded record's (residents never move).
            [$resident, $data] = WingAssignment::lockForUpdate($resident, $data);
            $resident->update($data);

            return $resident;
        }, attempts: 3);
    }
}
