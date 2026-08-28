<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Medication late tolerance
    |--------------------------------------------------------------------------
    |
    | A MedicationSchedule only transitions from "pending" to "late" once
    | its scheduled_at has passed by more than this many minutes.
    |
    */

    'late_tolerance_minutes' => (int) env('MEDICATION_LATE_TOLERANCE_MINUTES', 30),
];
