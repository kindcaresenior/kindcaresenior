<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionStatus;
use App\Exceptions\MedicationDataChanged;
use App\Exceptions\StaleMedicationLock;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use Carbon\Carbon;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Single place that implements the module's lock order:
 *
 *   medications (ascending id)  ->  prescription  ->  schedules (ascending id)
 *   ->  resident
 *
 * The resident row comes last: a resident's exit locks it for update after
 * everything else, and the writes that must respect the exit read it with a
 * shared lock after their own locks (TASK-770).
 *
 * Reads done before locking only discover which ids to lock. Everything is
 * reloaded and validated again under lock. If the prescription's medication
 * changed between discovery and lock, the transaction is undone and restarted
 * with the current ids (limited attempts); a medication is never locked out of
 * order. Callers must not nest this inside a transaction that already holds
 * other medication locks.
 */
class MedicationLockCoordinator
{
    private const ATTEMPTS = 3;

    /**
     * Run $callback in one transaction holding locks on the given medications.
     * Soft-deleted or missing medications are simply absent from the collection.
     *
     * @param  array<int, int|null>  $medicationIds
     * @param  Closure(Collection<int, Medication>): mixed  $callback
     */
    public function withMedications(array $medicationIds, Closure $callback): mixed
    {
        return DB::transaction(function () use ($medicationIds, $callback) {
            return $callback($this->lockMedications($medicationIds));
        }, self::ATTEMPTS);
    }

    /**
     * Run $callback in one transaction holding, in order, the locks on the
     * prescription's medication (plus $extraMedicationIds) and on the
     * prescription itself, reloaded under lock.
     *
     * @param  array<int, int|null>  $extraMedicationIds
     * @param  Closure(Prescription, Collection<int, Medication>): mixed  $callback
     *
     * @throws MedicationDataChanged when the ids kept changing
     */
    public function withPrescription(int $prescriptionId, array $extraMedicationIds, Closure $callback): mixed
    {
        for ($attempt = 1; $attempt <= self::ATTEMPTS; $attempt++) {
            $discovered = $this->discoverMedicationId($prescriptionId);

            try {
                return DB::transaction(function () use ($prescriptionId, $discovered, $extraMedicationIds, $callback) {
                    $medications = $this->lockMedications([$discovered, ...$extraMedicationIds]);

                    $prescription = Prescription::withTrashed()
                        ->whereKey($prescriptionId)
                        ->lockForUpdate()
                        ->firstOrFail();

                    // Only a different id is stale; the medication itself may be
                    // soft-deleted and therefore absent from the collection.
                    if ($prescription->medication_id !== $discovered) {
                        throw new StaleMedicationLock;
                    }

                    return $callback($prescription, $medications);
                }, self::ATTEMPTS);
            } catch (StaleMedicationLock) {
                continue;
            }
        }

        throw new MedicationDataChanged;
    }

    /**
     * Run $callback in one transaction holding, in order, the locks on the
     * medications of the resident's open prescriptions and of the doses to
     * cancel, on those prescriptions and on those doses. The callback then
     * locks the resident row itself. If a prescription or dose with a
     * medication not locked shows up meanwhile, it restarts.
     *
     * @param  Closure(Collection<int, Prescription>, Collection<int, MedicationSchedule>): mixed  $callback
     *
     * @throws MedicationDataChanged when the ids kept changing
     */
    public function withResidentExit(int $residentId, Carbon $from, Closure $callback): mixed
    {
        $prescriptions = fn () => Prescription::query()
            ->where('resident_id', $residentId)
            ->whereIn('status', [PrescriptionStatus::Active->value, PrescriptionStatus::Suspended->value]);
        $schedules = fn () => MedicationSchedule::query()
            ->where('resident_id', $residentId)
            ->whereIn('status', [MedicationScheduleStatus::Pending->value, MedicationScheduleStatus::Late->value])
            ->where('scheduled_at', '>=', $from->copy()->utc());

        for ($attempt = 1; $attempt <= self::ATTEMPTS; $attempt++) {
            $discovered = $this->discoverExitMedicationIds($prescriptions, $schedules);

            try {
                return DB::transaction(function () use ($prescriptions, $schedules, $discovered, $callback) {
                    $this->lockMedications($discovered);
                    $lockedPrescriptions = $prescriptions()->orderBy('id')->lockForUpdate()->get();
                    $lockedSchedules = $schedules()->orderBy('id')->lockForUpdate()->get();

                    $needed = $lockedPrescriptions->pluck('medication_id')->merge($lockedSchedules->pluck('medication_id'));
                    if ($needed->contains(fn ($id) => ! in_array((int) $id, $discovered, true))) {
                        throw new StaleMedicationLock;
                    }

                    return $callback($lockedPrescriptions, $lockedSchedules);
                }, self::ATTEMPTS);
            } catch (StaleMedicationLock) {
                continue;
            }
        }

        throw new MedicationDataChanged;
    }

    /**
     * Read, without locking, the medication ids of an exit. Protected so
     * tests can simulate a prescription created between discovery and lock.
     *
     * @return array<int, int>
     */
    protected function discoverExitMedicationIds(Closure $prescriptions, Closure $schedules): array
    {
        return $prescriptions()->pluck('medication_id')->merge($schedules()->pluck('medication_id'))->map(fn ($id) => (int) $id)->all();
    }

    /**
     * Read, without locking, the medication id used to decide what to lock.
     * Protected so tests can simulate a change between discovery and lock.
     */
    protected function discoverMedicationId(int $prescriptionId): int
    {
        return (int) Prescription::withTrashed()->whereKey($prescriptionId)->value('medication_id');
    }

    /**
     * @param  array<int, int|null>  $ids
     * @return Collection<int, Medication>
     */
    private function lockMedications(array $ids): Collection
    {
        $ids = collect($ids)->filter()->map(fn ($id) => (int) $id)->unique()->sort()->values();

        if ($ids->isEmpty()) {
            return new Collection;
        }

        return Medication::query()
            ->whereIn('id', $ids)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }
}
