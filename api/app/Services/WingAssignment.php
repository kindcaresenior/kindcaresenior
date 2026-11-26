<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\Wing;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

class WingAssignment
{
    /** Must run inside a transaction retried on deadlock. */
    public static function lock(int $id): ?Wing
    {
        return Wing::query()->lockForUpdate()->find($id);
    }

    /**
     * Lock the wings involved in an update, then the record, and apply the
     * wing rules to the payload. Wings are locked in id order before the
     * record, like FacilityService::updateWings.
     *
     * The final facility is $requestedFacilityId when the update moves the
     * record (admin moving an employee), otherwise the facility of the
     * reloaded record. $authorize runs on the reloaded record before any
     * wing rule, so a forbidden request gets 403, not a wing error.
     *
     * @template T of Model
     *
     * @param  T  $record
     * @param  (callable(T): void)|null  $authorize
     * @return array{0: T, 1: array<string, mixed>}
     */
    public static function lockForUpdate(Model $record, array $data, ?int $requestedFacilityId = null, ?callable $authorize = null): array
    {
        $ids = array_values(array_unique(array_filter([
            static::wingId($record->wing_id),
            static::sentWingId($data),
        ])));
        sort($ids);

        $wings = [];
        foreach ($ids as $id) {
            $wings[$id] = static::lock($id);
        }

        $record = $record->newQuery()->lockForUpdate()->findOrFail($record->getKey());

        // Rare case: the wing changed between reading the route model and
        // locking the record. Locking it now inverts the wing -> record order,
        // so callers must run inside DB::transaction(..., attempts: 3).
        $reloadedWingId = static::wingId($record->wing_id);
        if ($reloadedWingId !== null && ! array_key_exists($reloadedWingId, $wings)) {
            $wings[$reloadedWingId] = static::lock($reloadedWingId);
        }

        if ($authorize !== null) {
            $authorize($record);
        }

        $facilityId = $requestedFacilityId ?? static::wingId($record->facility_id);

        return [$record, static::apply($data, $record, $wings, $facilityId)];
    }

    /**
     * @param  array<int, Wing|null>  $wings
     * @return array<string, mixed>
     */
    private static function apply(array $data, Model $record, array $wings, ?int $facilityId): array
    {
        $currentWingId = static::wingId($record->wing_id);
        $sentWingId = static::sentWingId($data);

        if (array_key_exists('wing_id', $data) && $data['wing_id'] === null) {
            // Removing the wing is always allowed.
            return $data;
        }

        if (! array_key_exists('wing_id', $data) || $sentWingId === $currentWingId) {
            // Keeping the current wing (or omitting the field) keeps an
            // inactive one, but a detached wing or a different final facility
            // cannot keep the assignment.
            if ($currentWingId !== null && ! static::belongsTo($wings[$currentWingId] ?? null, $facilityId)) {
                $data['wing_id'] = null;
            }

            return $data;
        }

        static::validate($wings[$sentWingId] ?? null, $facilityId, requiresActive: true);

        return $data;
    }

    private static function wingId(mixed $value): ?int
    {
        return $value !== null ? (int) $value : null;
    }

    private static function sentWingId(array $data): ?int
    {
        return static::wingId($data['wing_id'] ?? null);
    }

    private static function belongsTo(?Wing $wing, ?int $facilityId): bool
    {
        return $facilityId !== null && $wing !== null && (int) $wing->facility_id === $facilityId;
    }

    public static function validate(?Wing $wing, ?int $facilityId, bool $requiresActive = false): void
    {
        if ($facilityId === null || $wing === null || (int) $wing->facility_id !== $facilityId
            || ($requiresActive && $wing->status !== Status::Active)) {
            throw ValidationException::withMessages(['wing_id' => 'The selected wing id is invalid.']);
        }
    }
}
