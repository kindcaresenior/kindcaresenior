<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\MedicationStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Events\RecordModified;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Support\DecimalQuantity;
use Carbon\Carbon;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class MedicationScheduleGenerator
{
    private const ALTERNATE_DAY_INTERVAL_HOURS = 48;

    public function __construct(
        private readonly MedicationLockCoordinator $locks,
        private readonly SystemSettingsService $settings,
    ) {}

    /**
     * The calendar day (midnight in the system time zone) that contains $now.
     * Dose times are wall-clock times in that zone and are stored in UTC.
     */
    public function dayOf(Carbon $now): Carbon
    {
        return Carbon::parse($now->copy()->setTimezone($this->settings->timezone())->toDateString(), $this->settings->timezone());
    }

    /**
     * Create the day's missing doses. With $notBefore, slots earlier than it
     * are skipped: used on a mid-day restart so a prescription created or
     * edited today does not get retroactive doses that would instantly be late.
     */
    public function generateForDate(Carbon $date, ?Carbon $notBefore = null): int
    {
        $this->closeExpired($date);

        $dateString = $date->toDateString();

        // Prescriptions of discontinued or deleted medications generate no
        // doses. Neither do those of a closed facility (TASK-765): only here,
        // not in appliesOn(), because a sync that finds it not applying would
        // delete the pending doses, and closing moves or deletes nothing.
        $prescriptions = Prescription::where('status', PrescriptionStatus::Active->value)
            ->whereHas('medication', fn ($query) => $query->where('status', MedicationStatus::Active->value))
            ->whereDoesntHave('resident.facility', fn ($query) => $query->whereNotNull('closed_at'))
            ->where('frequency_type', '!=', PrescriptionFrequencyType::Sos->value)
            ->whereDate('start_date', '<=', $dateString)
            ->where(function ($query) use ($dateString) {
                $query->whereNull('end_date')
                    ->orWhereDate('end_date', '>=', $dateString);
            })
            ->get();

        $created = 0;

        foreach ($prescriptions as $candidate) {
            // The query above only picks candidates. Each one is reloaded under
            // lock (medication first, then the prescription) and re-checked, so a
            // concurrent edit never leaks a stale medication or dose quantity.
            $created += $this->locks->withPrescription(
                $candidate->id,
                [],
                function (Prescription $prescription) use ($date, $notBefore) {
                    $prescription->load('medication');

                    return $this->appliesOn($prescription, $date)
                        ? $this->createMissingSchedules($prescription, $date, $notBefore)
                        : 0;
                }
            );
        }

        return $created;
    }

    /**
     * Reconcile today's not-yet-due schedules of a single prescription after
     * it was created, edited, suspended, closed or deleted.
     *
     * Only `pending` schedules still in the future are touched: doses already
     * due, administered, late or cancelled are clinical history and stay as
     * they are. Missing future doses are created, pending future doses that no
     * longer match the prescription are removed, and the ones that stay get the
     * prescription's current medication and dose quantity.
     *
     * $now is the instant used to SELECT the candidates. Every write
     * re-evaluates the clock and is conditional on `status = pending` and
     * `scheduled_at > now()`, so a dose that was administered or became due in
     * the meantime is never changed or removed.
     *
     * Audit events (RecordModified delete/update, attributed to $userId) are
     * dispatched only after the outermost transaction commits.
     *
     * @return array{created: int, removed: int, updated: int}
     */
    public function syncForPrescription(Prescription $prescription, ?Carbon $now = null, ?int $userId = null): array
    {
        $now ??= now();
        $date = $this->dayOf($now);

        return DB::transaction(function () use ($prescription, $now, $date, $userId) {
            $applies = $this->appliesOn($prescription, $date);
            $desired = $applies ? $this->scheduledTimesFor($prescription, $date) : [];

            $desiredKeys = array_map(fn (Carbon $t) => $t->format('Y-m-d H:i'), $desired);

            $removed = 0;
            $updated = 0;

            $candidates = MedicationSchedule::where('prescription_id', $prescription->id)
                ->where('status', MedicationScheduleStatus::Pending->value)
                ->where('scheduled_at', '>=', $date->copy()->startOfDay()->utc())
                ->where('scheduled_at', '<=', $date->copy()->endOfDay()->utc())
                ->where('scheduled_at', '>', $now)
                ->get();

            foreach ($candidates as $schedule) {
                if (! in_array($schedule->scheduled_at->format('Y-m-d H:i'), $desiredKeys, true)) {
                    $removed += $this->deleteIfStillPending($schedule, $userId) ? 1 : 0;

                    continue;
                }

                $updated += $this->refreshSnapshotIfStillPending($schedule, $prescription, $userId) ? 1 : 0;
            }

            $created = $applies ? $this->createMissingSchedules($prescription, $date, $now) : 0;

            return ['created' => $created, 'removed' => $removed, 'updated' => $updated];
        });
    }

    /**
     * Reconcile today's schedules of every prescription of a medication, e.g.
     * after it was discontinued or reactivated.
     */
    public function syncForMedication(Medication $medication, ?Carbon $now = null, ?int $userId = null): void
    {
        Prescription::where('medication_id', $medication->id)
            ->with('medication')
            ->get()
            ->each(fn (Prescription $prescription) => $this->syncForPrescription($prescription, $now, $userId));
    }

    /**
     * Delete a dose only if it is still pending and still in the future at the
     * moment of the write (one conditional DELETE, clock re-evaluated here).
     * The model may be stale: it can have been administered since it was read.
     *
     * @return bool Whether the dose was actually removed (and audited).
     */
    public function deleteIfStillPending(MedicationSchedule $schedule, ?int $userId = null): bool
    {
        $affected = MedicationSchedule::query()
            ->whereKey($schedule->id)
            ->where('status', MedicationScheduleStatus::Pending->value)
            ->where('scheduled_at', '>', now())
            ->delete();

        if ($affected !== 1) {
            return false;
        }

        $this->auditAfterCommit($schedule, $userId, 'delete');

        return true;
    }

    /**
     * Copy the prescription's current medication and dose quantity onto a future
     * pending dose, only if it is still pending and still in the future at the
     * moment of the write. Does nothing (and audits nothing) when the values
     * already match.
     *
     * @return bool Whether the dose was actually changed (and audited).
     */
    public function refreshSnapshotIfStillPending(MedicationSchedule $schedule, Prescription $prescription, ?int $userId = null): bool
    {
        $sameMedication = $schedule->medication_id === $prescription->medication_id;
        $sameQuantity = DecimalQuantity::toHundredths($schedule->dose_quantity) === DecimalQuantity::toHundredths($prescription->dose_quantity)
            && ($schedule->dose_quantity === null) === ($prescription->dose_quantity === null);

        if ($sameMedication && $sameQuantity) {
            return false;
        }

        $affected = MedicationSchedule::query()
            ->whereKey($schedule->id)
            ->where('status', MedicationScheduleStatus::Pending->value)
            ->where('scheduled_at', '>', now())
            ->update([
                'medication_id' => $prescription->medication_id,
                'dose_quantity' => $prescription->dose_quantity,
            ]);

        if ($affected !== 1) {
            return false;
        }

        $this->auditAfterCommit($schedule, $userId, 'update');

        return true;
    }

    /**
     * Create one dose unless it already exists. Tolerates a concurrent insert of
     * the same (prescription_id, scheduled_at): the unique index rejects the
     * duplicate and this returns false instead of throwing.
     *
     * @return bool Whether this call created the dose.
     */
    public function createScheduleIfAbsent(Prescription $prescription, Carbon $scheduledAt): bool
    {
        try {
            MedicationSchedule::create([
                'prescription_id' => $prescription->id,
                'resident_id' => $prescription->resident_id,
                'medication_id' => $prescription->medication_id,
                'dose_quantity' => $prescription->dose_quantity,
                'scheduled_at' => $scheduledAt,
                'status' => MedicationScheduleStatus::Pending,
            ]);

            return true;
        } catch (UniqueConstraintViolationException) {
            return false;
        }
    }

    /**
     * Create the schedules of $prescription for $date that do not exist yet.
     * When $notBefore is given, slots earlier than it are skipped.
     */
    private function createMissingSchedules(Prescription $prescription, Carbon $date, ?Carbon $notBefore = null): int
    {
        $created = 0;

        foreach ($this->scheduledTimesFor($prescription, $date) as $scheduledAt) {
            if ($notBefore !== null && $scheduledAt->lt($notBefore)) {
                continue;
            }

            if ($this->createScheduleIfAbsent($prescription, $scheduledAt)) {
                $created++;
            }
        }

        return $created;
    }

    private function auditAfterCommit(MedicationSchedule $schedule, ?int $userId, string $action): void
    {
        $scheduleId = $schedule->id;
        $residentId = $schedule->resident_id;

        DB::afterCommit(fn () => RecordModified::dispatch(
            MedicationSchedule::class,
            $scheduleId,
            $residentId,
            $userId,
            $action
        ));
    }

    /**
     * @return array<int, Carbon> Dose datetimes the prescription defines for $date.
     */
    private function scheduledTimesFor(Prescription $prescription, Carbon $date): array
    {
        if ($prescription->frequency_type === PrescriptionFrequencyType::Sos) {
            return [];
        }

        if ($prescription->interval_hours === self::ALTERNATE_DAY_INTERVAL_HOURS
            && ! $this->isAlternateDay($prescription->start_date, $date)) {
            return [];
        }

        $times = $prescription->frequency_times;

        if (! is_array($times) || empty($times)) {
            return [];
        }

        $dateString = $date->toDateString();

        // Times are stored as HH:MM wall-clock in the system time zone; the
        // dose instant is stored in UTC.
        $zone = $this->settings->timezone();

        return array_map(fn (string $time) => Carbon::parse($dateString.' '.$time, $zone)->utc(), $times);
    }

    /**
     * Whether the prescription is active and inside its validity window on $date.
     */
    private function appliesOn(Prescription $prescription, Carbon $date): bool
    {
        if ($prescription->trashed() || $prescription->status !== PrescriptionStatus::Active) {
            return false;
        }

        // A deleted medication resolves to null (soft-delete scope).
        if ($prescription->medication?->status !== MedicationStatus::Active) {
            return false;
        }

        // Calendar-day comparison: start/end are date-only values, and $date is
        // a day in the system time zone, so instants cannot be compared.
        $day = $date->toDateString();

        if ($prescription->start_date->toDateString() > $day) {
            return false;
        }

        return $prescription->end_date === null
            || $prescription->end_date->toDateString() >= $day;
    }

    /**
     * Alternate-day prescriptions (interval_hours = 48) are dosed on the
     * start date and then every two days, so only even parity days.
     */
    private function isAlternateDay(Carbon $startDate, Carbon $date): bool
    {
        $daysSinceStart = Carbon::parse($startDate->toDateString(), 'UTC')
            ->diffInDays(Carbon::parse($date->toDateString(), 'UTC'));

        return $daysSinceStart % 2 === 0;
    }

    /**
     * Close the active prescriptions whose end date is before $date (a day in
     * the system time zone). Each candidate is reloaded under lock and
     * re-checked, so a concurrent edit that extends the end date is never
     * overwritten. This is a system action: audited with a null user.
     */
    public function closeExpired(Carbon $date): int
    {
        $day = $date->toDateString();

        $candidates = Prescription::where('status', PrescriptionStatus::Active->value)
            ->whereNotNull('end_date')
            ->whereDate('end_date', '<', $day)
            ->pluck('id');

        $closed = 0;

        foreach ($candidates as $prescriptionId) {
            $closed += $this->locks->withPrescription(
                $prescriptionId,
                [],
                function (Prescription $prescription) use ($day) {
                    if ($prescription->trashed()
                        || $prescription->status !== PrescriptionStatus::Active
                        || $prescription->end_date === null
                        || $prescription->end_date->toDateString() >= $day) {
                        return 0;
                    }

                    $prescription->status = PrescriptionStatus::Closed;
                    $prescription->save();

                    $prescriptionId = $prescription->id;
                    $residentId = $prescription->resident_id;

                    DB::afterCommit(fn () => RecordModified::dispatch(
                        Prescription::class,
                        (string) $prescriptionId,
                        (string) $residentId,
                        null,
                        'update'
                    ));

                    return 1;
                }
            );
        }

        return $closed;
    }
}
