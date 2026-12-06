<?php

namespace App\Services;

use App\Enums\MedicationStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Enums\ResidentStatus;
use App\Events\RecordModified;
use App\Exceptions\DoseQuantityReviewRequired;
use App\Exceptions\MedicationNotEligible;
use App\Exceptions\PrescriptionClosed;
use App\Exceptions\ResidentDischarged;
use App\Exceptions\StockUnitChanged;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Creates, edits and deletes prescriptions together with their same-day
 * schedule sync, in ONE transaction that follows the module's lock order
 * (see MedicationLockCoordinator). A failure in the sync undoes the
 * prescription write as well.
 */
class PrescriptionWriteService
{
    public function __construct(
        private readonly MedicationLockCoordinator $locks,
        private readonly MedicationScheduleGenerator $generator,
        private readonly PrescriptionFrequencyCalculator $frequencyCalculator,
    ) {}

    /**
     * @param  array<string, mixed>  $data  validated payload (may include expected_stock_unit)
     */
    public function create(Resident $resident, array $data, User $user): Prescription
    {
        return $this->locks->withMedications([$data['medication_id']], function (Collection $medications) use ($resident, $data, $user) {
            $medication = $medications->get((int) $data['medication_id']);

            $this->assertEligible($medication, $resident);
            $this->assertExpectedUnit($data, $medication);
            $this->assertResidentStayed($resident->id);

            $prescription = $resident->prescriptions()->create([
                'medication_id' => $data['medication_id'],
                'author_id' => $user->id,
                'prescribing_doctor' => $data['prescribing_doctor'] ?? null,
                'dosage' => $data['dosage'],
                'dose_quantity' => $data['dose_quantity'] ?? null,
                'route' => $data['route'],
                'frequency_type' => $data['frequency_type'],
                'interval_hours' => $data['interval_hours'] ?? null,
                'first_dose_time' => $data['first_dose_time'] ?? null,
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'] ?? null,
                'instructions' => $data['instructions'] ?? null,
                'status' => $data['status'] ?? PrescriptionStatus::Active->value,
            ]);

            $this->applyFrequencyTimes($prescription, $data);
            $prescription->save();

            $this->generator->syncForPrescription($prescription->load('medication'), null, $user->id);
            $this->auditAfterCommit($prescription, $user, 'create');

            return $prescription;
        });
    }

    /**
     * @param  array<string, mixed>  $data  validated payload (may include expected_stock_unit)
     */
    public function update(Prescription $routePrescription, array $data, User $user): Prescription
    {
        $newMedicationId = isset($data['medication_id']) ? (int) $data['medication_id'] : null;

        return $this->locks->withPrescription(
            $routePrescription->id,
            [$newMedicationId],
            function (Prescription $prescription, Collection $medications) use ($data, $user, $newMedicationId) {
                $targetId = $newMedicationId ?? $prescription->medication_id;
                $target = $medications->get($targetId);
                $changed = $targetId !== $prescription->medication_id;

                // Closed is final, checked on the locked copy: a resident who
                // returns gets new prescriptions, never the closed ones.
                if ($prescription->status === PrescriptionStatus::Closed
                    && isset($data['status']) && $data['status'] !== PrescriptionStatus::Closed->value) {
                    throw new PrescriptionClosed;
                }

                if (($data['status'] ?? null) === PrescriptionStatus::Active->value
                    && $prescription->status !== PrescriptionStatus::Active) {
                    $this->assertResidentStayed($prescription->resident_id);
                }

                if ($changed) {
                    $this->assertEligible($target, $prescription->resident);

                    // A quantity written for the old medication's unit must not be
                    // carried over to the new one without an explicit decision.
                    if ($prescription->dose_quantity !== null && ! array_key_exists('dose_quantity', $data)) {
                        throw new DoseQuantityReviewRequired;
                    }
                }

                // The unit the client saw is only checked when this write carries a quantity.
                if ($target !== null) {
                    $this->assertExpectedUnit($data, $target);
                }

                unset($data['expected_stock_unit']);

                $prescription->update($data);
                $this->applyFrequencyTimes($prescription, $data);
                $prescription->save();

                $this->generator->syncForPrescription($prescription->load('medication'), null, $user->id);
                $this->auditAfterCommit($prescription, $user, 'update');

                return $prescription;
            }
        );
    }

    public function delete(Prescription $routePrescription, User $user): void
    {
        $this->locks->withPrescription($routePrescription->id, [], function (Prescription $prescription) use ($user) {
            $prescription->delete();

            $this->generator->syncForPrescription($prescription, null, $user->id);
            $this->auditAfterCommit($prescription, $user, 'delete');
        });
    }

    /**
     * A resident who left gets no new or reactivated prescription. Read last,
     * with a shared lock, after the medication and prescription locks: the
     * exit locks the resident for update after the same locks, so one of the
     * two always sees the other (TASK-770).
     */
    private function assertResidentStayed(int $residentId): void
    {
        $status = Resident::withTrashed()->whereKey($residentId)->sharedLock()->value('status');

        if ($status !== null && in_array($status instanceof ResidentStatus ? $status->value : $status, ResidentStatus::exits(), true)) {
            throw new ResidentDischarged;
        }
    }

    /**
     * The medication must exist (not soft-deleted), be active and belong to the
     * resident's facility. Re-checked under lock; the FormRequest only gives an
     * early answer.
     */
    private function assertEligible(?Medication $medication, ?Resident $resident): void
    {
        if ($medication === null
            || $medication->status !== MedicationStatus::Active
            || ($resident !== null && $medication->facility_id !== $resident->facility_id)) {
            throw new MedicationNotEligible;
        }
    }

    /**
     * When the payload carries a quantity, the unit the client reviewed must
     * still be the medication's current unit (compared under lock).
     *
     * @param  array<string, mixed>  $data
     */
    private function assertExpectedUnit(array $data, ?Medication $medication): void
    {
        if (($data['dose_quantity'] ?? null) === null || $medication === null) {
            return;
        }

        if (($data['expected_stock_unit'] ?? null) !== $medication->stock_unit) {
            throw new StockUnitChanged;
        }
    }

    /**
     * Compute and persist the derived frequency fields.
     *
     * `frequency_times` is always system-computed: fixed schedules get the
     * times generated by the calculator; SOS prescriptions force
     * interval_hours, first_dose_time and frequency_times to null.
     *
     * @param  array<string, mixed>  $data
     */
    private function applyFrequencyTimes(Prescription $prescription, array $data): void
    {
        $frequencyType = isset($data['frequency_type'])
            ? PrescriptionFrequencyType::from($data['frequency_type'])
            : $prescription->frequency_type;

        if ($frequencyType === PrescriptionFrequencyType::Sos) {
            $prescription->interval_hours = null;
            $prescription->first_dose_time = null;
            $prescription->frequency_times = null;

            return;
        }

        $intervalHours = $data['interval_hours']
            ?? $prescription->interval_hours
            ?? 0;

        $firstDoseTime = $data['first_dose_time']
            ?? $prescription->first_dose_time
            ?? '00:00';

        $prescription->interval_hours = $intervalHours;
        $prescription->first_dose_time = $firstDoseTime;
        $prescription->frequency_times = $this->frequencyCalculator->calculate($intervalHours, $firstDoseTime);
    }

    private function auditAfterCommit(Prescription $prescription, User $user, string $action): void
    {
        $prescriptionId = $prescription->id;
        $residentId = $prescription->resident_id;
        $userId = $user->id;

        DB::afterCommit(fn () => RecordModified::dispatch(
            Prescription::class,
            $prescriptionId,
            $residentId,
            $userId,
            $action
        ));
    }
}
