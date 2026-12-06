<?php

namespace App\Services;

use App\Models\Wing;
use Illuminate\Support\Facades\DB;

class WingService
{
    /** A wing is created only in an open facility, or with no facility. */
    public function create(array $data): Wing
    {
        return DB::transaction(function () use ($data) {
            FacilityService::lockForAssignment($data['facility_id'] ?? null);

            return Wing::create($data)->refresh();
        }, attempts: 3);
    }
}
