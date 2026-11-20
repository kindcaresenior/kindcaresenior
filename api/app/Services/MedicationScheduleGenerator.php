<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\MedicationStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class MedicationScheduleGenerator
{
    private const ALTERNATE_DAY_INTERVAL_HOURS = 48;

    public function generateForDate(Carbon $date): int
    {
        $dateString = $date->toDateString();

        // Prescriptions of discontinued or deleted medications generate no doses.
        $prescriptions = Prescription::where('status', PrescriptionStatus::Active->value)
            ->whereHas('medication', fn ($query) => $query->where('status', MedicationStatus::Active->value))
            ->where('frequency_type', '!=', PrescriptionFrequencyType::Sos->value)
            ->whereDate('start_date', '<=', $dateString)
            ->where(function ($query) use ($dateString) {
                $query->whereNull('end_date')
                    ->orWhereDate('end_date', '>=', $dateString);
            })
            ->get();

        $created = 0;

        foreach ($prescriptions as $prescription) {
            $created += $this->createMissingSchedules($prescription, $date);
        }

        return $created;
    }

    /**
     * Reconcile today's not-yet-due schedules of a single prescription after
     * it was created, edited, suspended, closed or deleted.
     *
     * Only `pending` schedules still in the future are touched: doses already
     * due, administered, late or cancelled are clinical history and stay as
     * they are. Missing future doses are created; pending future doses that
     * no longer match the prescription are removed.
     *
     * @return array{created: int, removed: int}
     */
    public function syncForPrescription(Prescription $prescription, ?Carbon $now = null): array
    {
        $now ??= now();
        $date = $now->copy()->startOfDay();

        return DB::transaction(function () use ($prescription, $now, $date) {
            $applies = $this->appliesOn($prescription, $date);
            $desired = $applies ? $this->scheduledTimesFor($prescription, $date) : [];

            $desiredKeys = array_map(fn (Carbon $t) => $t->format('Y-m-d H:i'), $desired);

            $removed = 0;

            $stale = MedicationSchedule::where('prescription_id', $prescription->id)
                ->where('status', MedicationScheduleStatus::Pending->value)
                ->whereDate('scheduled_at', $date->toDateString())
                ->where('scheduled_at', '>', $now)
                ->get();

            foreach ($stale as $schedule) {
                if (! in_array($schedule->scheduled_at->format('Y-m-d H:i'), $desiredKeys, true)) {
                    $schedule->delete();
                    $removed++;
                }
            }

            $created = $applies ? $this->createMissingSchedules($prescription, $date, $now) : 0;

            return ['created' => $created, 'removed' => $removed];
        });
    }

    /**
     * Reconcile today's schedules of every prescription of a medication, e.g.
     * after it was discontinued or reactivated.
     */
    public function syncForMedication(Medication $medication, ?Carbon $now = null): void
    {
        Prescription::where('medication_id', $medication->id)
            ->with('medication')
            ->get()
            ->each(fn (Prescription $prescription) => $this->syncForPrescription($prescription, $now));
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

            $exists = MedicationSchedule::where('prescription_id', $prescription->id)
                ->where('scheduled_at', $scheduledAt)
                ->exists();

            if ($exists) {
                continue;
            }

            MedicationSchedule::create([
                'prescription_id' => $prescription->id,
                'resident_id' => $prescription->resident_id,
                'medication_id' => $prescription->medication_id,
                'dose_quantity' => $prescription->dose_quantity,
                'scheduled_at' => $scheduledAt,
                'status' => MedicationScheduleStatus::Pending,
            ]);

            $created++;
        }

        return $created;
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

        // Times are stored as HH:MM.
        return array_map(fn (string $time) => Carbon::parse($dateString.' '.$time), $times);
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

        $day = $date->copy()->startOfDay();

        if ($prescription->start_date->copy()->startOfDay()->gt($day)) {
            return false;
        }

        return $prescription->end_date === null
            || $prescription->end_date->copy()->startOfDay()->gte($day);
    }

    /**
     * Alternate-day prescriptions (interval_hours = 48) are dosed on the
     * start date and then every two days, so only even parity days.
     */
    private function isAlternateDay(Carbon $startDate, Carbon $date): bool
    {
        $daysSinceStart = $startDate->copy()->startOfDay()->diffInDays($date->copy()->startOfDay());

        return $daysSinceStart % 2 === 0;
    }
}
