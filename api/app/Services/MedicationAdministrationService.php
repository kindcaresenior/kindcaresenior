<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Events\RecordModified;
use App\Exceptions\DoseTooEarly;
use App\Exceptions\DuplicatePrnDose;
use App\Exceptions\MedicationDataChanged;
use App\Exceptions\PrnNotAllowed;
use App\Exceptions\ScheduleNotesRequired;
use App\Exceptions\ScheduleTransitionNotAllowed;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * Coordinates administering, cancelling and PRN-registering a dose: one
 * transaction with the locks, the write, the stock deduction and the audit
 * events (dispatched only after the outermost commit).
 *
 * Lock order across the module: medication first, then the schedule.
 */
class MedicationAdministrationService
{
    public function __construct(
        private readonly MedicationStockService $stock,
        private readonly MedicationLockCoordinator $locks,
    ) {}

    /**
     * Move an open dose (pending or late) to administered or cancelled.
     *
     * @param  array{notes?: string|null}  $data
     *
     * @throws ScheduleTransitionNotAllowed
     * @throws ScheduleNotesRequired
     * @throws MedicationDataChanged
     */
    public function changeStatus(
        MedicationSchedule $routeSchedule,
        MedicationScheduleStatus $to,
        array $data,
        User $user,
    ): MedicationSchedule {
        // The medication id read from the route-bound model is only used to
        // find the row to lock first. The schedule is reloaded under lock and
        // every rule is checked against that copy.
        $schedule = DB::transaction(function () use ($routeSchedule, $to, $data, $user) {
            $medication = $this->stock->lockMedication($routeSchedule->medication_id);

            $schedule = MedicationSchedule::query()
                ->whereKey($routeSchedule->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($schedule->medication_id !== $routeSchedule->medication_id) {
                throw new MedicationDataChanged;
            }

            // Transition first: a forbidden transition is reported as such,
            // regardless of the notes.
            if (! $this->canTransition($schedule->status, $to)) {
                throw new ScheduleTransitionNotAllowed;
            }

            if ($to === MedicationScheduleStatus::Administered) {
                $earlyMinutes = (int) app(SystemSettingsService::class)->all()['medication_early_minutes'];
                $administrableAt = $schedule->scheduled_at->copy()->subMinutes($earlyMinutes);

                if (now()->lt($administrableAt)) {
                    throw new DoseTooEarly($schedule->scheduled_at, $administrableAt, $earlyMinutes);
                }
            }

            if ($to === MedicationScheduleStatus::Cancelled && empty($data['notes'] ?? null)) {
                throw new ScheduleNotesRequired;
            }

            $update = ['status' => $to->value];

            if ($to === MedicationScheduleStatus::Administered) {
                $update['administered_at'] = now();
                $update['administered_by'] = $user->id;
            }

            if (array_key_exists('notes', $data)) {
                $update['notes'] = $data['notes'];
            }

            $schedule->update($update);

            if ($to === MedicationScheduleStatus::Administered) {
                $this->stock->deduct($medication, $schedule->dose_quantity, $user->id);
            }

            $this->auditAfterCommit($schedule, $user, 'update');

            return $schedule;
        });

        return $schedule;
    }

    /**
     * Register an as-needed (SOS) administration right now.
     *
     * The prescription is reloaded under lock (medication first, then the
     * prescription) before its medication and dose quantity are copied, so an
     * edit made after the route loaded it cannot leak a stale value.
     *
     * @throws DuplicatePrnDose
     * @throws PrnNotAllowed
     */
    public function administerPrn(Prescription $routePrescription, User $user, ?string $notes): MedicationSchedule
    {
        $now = now();

        // Two PRN doses of the same prescription in the same second violate the
        // unique (prescription_id, scheduled_at) index. The transaction rolls
        // back (no stock deducted) and the API answers 409.
        try {
            return $this->locks->withPrescription(
                $routePrescription->id,
                [],
                function (Prescription $prescription, Collection $medications) use ($user, $notes, $now) {
                    if ($prescription->trashed()
                        || $prescription->frequency_type !== PrescriptionFrequencyType::Sos
                        || $prescription->status !== PrescriptionStatus::Active) {
                        throw new PrnNotAllowed;
                    }

                    $schedule = MedicationSchedule::create([
                        'prescription_id' => $prescription->id,
                        'resident_id' => $prescription->resident_id,
                        'medication_id' => $prescription->medication_id,
                        'dose_quantity' => $prescription->dose_quantity,
                        'scheduled_at' => $now,
                        'status' => MedicationScheduleStatus::Administered->value,
                        'administered_at' => $now,
                        'administered_by' => $user->id,
                        'notes' => $notes,
                    ]);

                    $this->stock->deduct($medications->get($prescription->medication_id), $schedule->dose_quantity, $user->id);

                    $this->auditAfterCommit($schedule, $user, 'create');

                    return $schedule;
                }
            );
        } catch (UniqueConstraintViolationException) {
            throw new DuplicatePrnDose;
        }
    }

    /**
     * Only open doses (pending or late) can be administered or cancelled.
     * Administered and cancelled are terminal, and `late` is assigned only by
     * the overdue job, never through the API.
     */
    private function canTransition(MedicationScheduleStatus $from, MedicationScheduleStatus $to): bool
    {
        $open = [MedicationScheduleStatus::Pending, MedicationScheduleStatus::Late];
        $targets = [MedicationScheduleStatus::Administered, MedicationScheduleStatus::Cancelled];

        return in_array($from, $open, true) && in_array($to, $targets, true);
    }

    private function auditAfterCommit(MedicationSchedule $schedule, User $user, string $action): void
    {
        $scheduleId = $schedule->id;
        $residentId = $schedule->resident_id;
        $userId = $user->id;

        DB::afterCommit(fn () => RecordModified::dispatch(
            MedicationSchedule::class,
            $scheduleId,
            $residentId,
            $userId,
            $action
        ));
    }
}
