<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\Wing;
use Illuminate\Validation\ValidationException;

class WingAssignment
{
    /** Must run inside the transaction that writes the assignment. */
    public static function lock(int $id): ?Wing
    {
        return Wing::query()->lockForUpdate()->find($id);
    }

    public static function validate(?Wing $wing, ?int $facilityId, bool $requiresActive = false): void
    {
        if ($facilityId === null || $wing === null || (int) $wing->facility_id !== $facilityId
            || ($requiresActive && $wing->status !== Status::Active)) {
            throw ValidationException::withMessages(['wing_id' => 'The selected wing id is invalid.']);
        }
    }
}
