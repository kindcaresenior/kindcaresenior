<?php

namespace App\Http\Controllers\Concerns;

use App\Models\HealthRecord;
use App\Models\NursingNote;
use App\Models\Prescription;
use App\Models\Resident;

trait ChecksResidentRecordOwnership
{
    protected function assertOwned(Resident $resident, HealthRecord|NursingNote|Prescription $record): void
    {
        abort_unless($record->resident_id === $resident->id, 404);
    }
}
