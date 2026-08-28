<?php

namespace App\Events;

use Illuminate\Foundation\Events\Dispatchable;

final class MedicationScheduleOverdue
{
    use Dispatchable;

    public function __construct(
        public int $medicationScheduleId,
        public int $residentId,
        public int $facilityId
    ) {}
}
