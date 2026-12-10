<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionStatus;
use App\Enums\ResidentStatus;
use App\Events\RecordModified;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ResidentService
{
    public function __construct(
        private readonly MedicationLockCoordinator $locks,
        private readonly SystemSettingsService $settings,
    ) {}

    public function create(array $data): Resident
    {
        return DB::transaction(function () use ($data) {
            FacilityService::lockForAssignment($data['facility_id']);
            if (isset($data['wing_id'])) {
                WingAssignment::validate(WingAssignment::lock((int) $data['wing_id']), $data['facility_id'], requiresActive: true);
            }

            $data = $this->withExitDates($data, ResidentStatus::from($data['status'] ?? ResidentStatus::Active->value));
            $this->assertDatesInOrder(new Resident($data));

            return Resident::create($data);
        }, attempts: 3);
    }

    /**
     * An exit (discharge, external transfer or death) closes the resident's
     * open prescriptions and cancels the pending or late doses from the exit
     * moment on, in the same transaction (TASK-770). Doses before it stay
     * and can still be checked; administered doses never change.
     */
    public function update(Resident $resident, array $data, ?User $user = null): Resident
    {
        $target = ResidentStatus::from($data['status'] ?? $resident->status?->value ?? ResidentStatus::Active->value);
        $data = $this->withExitDates($data, $target);

        // A new exit, or a corrected exit moment, cancels from that moment.
        // Sending the same moment again changes nothing.
        $exitAt = $target->isExit() ? ($data['discharged_at'] ?? null) : null;

        if ($exitAt === null) {
            return DB::transaction(fn () => $this->save($resident, $data), attempts: 3);
        }

        return $this->locks->withResidentExit(
            $resident->id,
            $exitAt,
            function (Collection $prescriptions, Collection $schedules) use ($resident, $data, $user) {
                $resident = $this->save($resident, $data);
                $this->closePrescriptions($prescriptions, $user);
                $this->cancelSchedules($schedules, $user);

                return $resident;
            },
        );
    }

    private function save(Resident $resident, array $data): Resident
    {
        // Reactivating keeps the facility from closing until saved.
        if (in_array($data['status'] ?? null, ResidentStatus::keepsWing(), true)) {
            FacilityService::lockForAssignment($resident->facility_id);
        }

        // The final facility is the reloaded record's (residents never move).
        [$resident, $data] = WingAssignment::lockForUpdate($resident, $data);
        $resident->fill($data);
        $this->assertDatesInOrder($resident);
        $resident->save();

        return $resident;
    }

    /**
     * The exit moment arrives in UTC (normalized by the request) and the
     * discharge date is its day in the system time zone. A resident who is
     * not out has neither: returning clears them, and so does any save of a
     * legacy record that kept a discharge date while still in the facility.
     */
    private function withExitDates(array $data, ResidentStatus $target): array
    {
        if (! $target->isExit()) {
            $data['discharged_at'] = null;
            $data['discharge_date'] = null;

            return $data;
        }

        if (isset($data['discharged_at'])) {
            $data['discharged_at'] = Carbon::parse($data['discharged_at'])->utc();
            $data['discharge_date'] = $data['discharged_at']->copy()->setTimezone($this->settings->timezone())->toDateString();
        }

        return $data;
    }

    /**
     * The discharge may be on the admission day, never before it. Checked
     * when either date changes; the error goes to the admission date only
     * when that is the date changed.
     */
    private function assertDatesInOrder(Resident $resident): void
    {
        if ($resident->discharge_date === null || $resident->admission_date === null
            || ! $resident->discharge_date->lt($resident->admission_date)
            || ($resident->exists && ! $resident->isDirty(['admission_date', 'discharge_date']))) {
            return;
        }

        $rule = $resident->exists && ! $resident->isDirty('discharge_date')
            ? ['admission_date' => 'before_or_equal:discharge_date']
            : ['discharged_at' => 'after_or_equal:admission_date'];

        Validator::make([
            'admission_date' => $resident->admission_date->toDateString(),
            'discharge_date' => $resident->discharge_date->toDateString(),
            'discharged_at' => $resident->discharge_date->toDateString(),
        ], $rule)->validate();
    }

    /** @param Collection<int, Prescription> $prescriptions */
    private function closePrescriptions(Collection $prescriptions, ?User $user): void
    {
        foreach ($prescriptions as $prescription) {
            $prescription->status = PrescriptionStatus::Closed;
            $prescription->save();
            $this->auditAfterCommit(Prescription::class, $prescription->id, $prescription->resident_id, $user);
        }
    }

    /** @param Collection<int, MedicationSchedule> $schedules */
    private function cancelSchedules(Collection $schedules, ?User $user): void
    {
        foreach ($schedules as $schedule) {
            $schedule->update(['status' => MedicationScheduleStatus::Cancelled->value]);
            $this->auditAfterCommit(MedicationSchedule::class, $schedule->id, $schedule->resident_id, $user);
        }
    }

    private function auditAfterCommit(string $model, int $id, int $residentId, ?User $user): void
    {
        $userId = $user ? (string) $user->id : null;

        DB::afterCommit(fn () => RecordModified::dispatch($model, (string) $id, (string) $residentId, $userId, 'update'));
    }
}
