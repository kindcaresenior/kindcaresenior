<?php

namespace App\Services;

use App\Enums\ResidentStatus;
use App\Models\Resident;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ResidentService
{
    public function create(array $data): Resident
    {
        return DB::transaction(function () use ($data) {
            FacilityService::lockForAssignment($data['facility_id']);
            if (isset($data['wing_id'])) {
                WingAssignment::validate(WingAssignment::lock((int) $data['wing_id']), $data['facility_id'], requiresActive: true);
            }

            return Resident::create($data);
        }, attempts: 3);
    }

    public function update(Resident $resident, array $data): Resident
    {
        return DB::transaction(function () use ($resident, $data) {
            // Reactivating keeps the facility from closing until saved.
            if (in_array($data['status'] ?? null, ResidentStatus::keepsWing(), true)) {
                FacilityService::lockForAssignment($resident->facility_id);
            }

            // The final facility is the reloaded record's (residents never move).
            [$resident, $data] = WingAssignment::lockForUpdate($resident, $data);
            $resident->fill($data);

            // Discharge is at least one day after admission. The effective
            // dates on the locked record are compared, also when a legacy
            // discharge date was not touched: the form shows the field, so the
            // update must correct or clear it. The error goes to the admission
            // date only when that is the date being changed.
            if ($resident->discharge_date !== null && $resident->discharge_date->lte($resident->admission_date)) {
                $rule = $resident->isDirty('admission_date') && ! $resident->isDirty('discharge_date')
                    ? ['admission_date' => 'before:discharge_date']
                    : ['discharge_date' => 'after:admission_date'];

                Validator::make([
                    'admission_date' => $resident->admission_date->toDateString(),
                    'discharge_date' => $resident->discharge_date->toDateString(),
                ], $rule)->validate();
            }

            $resident->save();

            return $resident;
        }, attempts: 3);
    }
}
