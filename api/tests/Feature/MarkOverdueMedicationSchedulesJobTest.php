<?php

use App\Enums\MedicationScheduleStatus;
use App\Events\MedicationScheduleOverdue;
use App\Events\RecordModified;
use App\Jobs\MarkOverdueMedicationSchedulesJob;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->facility = Facility::factory()->create();

    $this->user = User::factory()->create(['facility_id' => $this->facility->id]);
    $this->medication = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);

    $this->prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'status' => 'active',
        'start_date' => now()->subDays(10)->toDateString(),
    ]);
});

function createSchedule(Carbon\Carbon $scheduledAt, string $status = 'pending'): MedicationSchedule
{
    return MedicationSchedule::factory()->create([
        'prescription_id' => test()->prescription->id,
        'resident_id' => test()->resident->id,
        'medication_id' => test()->medication->id,
        'scheduled_at' => $scheduledAt,
        'status' => $status,
    ]);
}

it('marks pending schedules whose time passed beyond the tolerance as late', function () {
    $schedule = createSchedule(now()->subMinutes(45));

    (new MarkOverdueMedicationSchedulesJob)->handle();

    expect($schedule->fresh()->status)->toBe(MedicationScheduleStatus::Late);
});

it('keeps pending schedules within the tolerance as pending', function () {
    $schedule = createSchedule(now()->subMinutes(15));

    (new MarkOverdueMedicationSchedulesJob)->handle();

    expect($schedule->fresh()->status)->toBe(MedicationScheduleStatus::Pending);
});

it('never changes administered or cancelled schedules even if overdue', function () {
    $administered = createSchedule(now()->subHours(2), 'administered');
    $cancelled = createSchedule(now()->subMinutes(150), 'cancelled');

    (new MarkOverdueMedicationSchedulesJob)->handle();

    expect($administered->fresh()->status)->toBe(MedicationScheduleStatus::Administered);
    expect($cancelled->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled);
});

it('dispatches the overdue event and audit event once per marked schedule', function () {
    Event::fake([MedicationScheduleOverdue::class, RecordModified::class]);

    createSchedule(now()->subMinutes(45));
    createSchedule(now()->subMinutes(60));
    createSchedule(now()->subMinutes(15));

    (new MarkOverdueMedicationSchedulesJob)->handle();

    Event::assertDispatched(MedicationScheduleOverdue::class, function ($event) {
        return $event->residentId === test()->resident->id
            && $event->facilityId === test()->facility->id;
    });
    Event::assertDispatchedTimes(MedicationScheduleOverdue::class, 2);

    Event::assertDispatched(RecordModified::class, function ($event) {
        return $event->modelClass === MedicationSchedule::class
            && $event->userId === null
            && $event->action === 'update';
    });
    Event::assertDispatchedTimes(RecordModified::class, 2);
});

it('does not re-dispatch the events on a second run', function () {
    Event::fake([MedicationScheduleOverdue::class, RecordModified::class]);

    createSchedule(now()->subMinutes(45));

    (new MarkOverdueMedicationSchedulesJob)->handle();
    (new MarkOverdueMedicationSchedulesJob)->handle();

    Event::assertDispatchedTimes(MedicationScheduleOverdue::class, 1);
    Event::assertDispatchedTimes(RecordModified::class, 1);
});

it('uses the configured late tolerance minutes', function () {
    config(['medications.late_tolerance_minutes' => 5]);

    $schedule = createSchedule(now()->subMinutes(10));

    (new MarkOverdueMedicationSchedulesJob)->handle();

    expect($schedule->fresh()->status)->toBe(MedicationScheduleStatus::Late);
});

it('skips schedules whose resident was removed without crashing', function () {
    Event::fake([MedicationScheduleOverdue::class, RecordModified::class]);

    $removedResident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $orphan = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescription->id,
        'resident_id' => $removedResident->id,
        'medication_id' => $this->medication->id,
        'scheduled_at' => now()->subMinutes(45),
        'status' => 'pending',
    ]);
    $valid = createSchedule(now()->subMinutes(50));

    // Simulate leftover data: the resident row disappears while the schedule
    // keeps pointing at it (no FK cascade on medication_schedules).
    $removedResident->delete();

    (new MarkOverdueMedicationSchedulesJob)->handle();

    expect($orphan->fresh()->status)->toBe(MedicationScheduleStatus::Pending)
        ->and($valid->fresh()->status)->toBe(MedicationScheduleStatus::Late);

    Event::assertDispatchedTimes(MedicationScheduleOverdue::class, 1);
    Event::assertDispatchedTimes(RecordModified::class, 1);
});

it('uses a changed saved late tolerance without restarting the job', function () {
    $setting = SystemSetting::create(['key' => 'medication_late_minutes', 'value' => 30]);
    $schedule = createSchedule(now()->subMinutes(10));
    $job = new MarkOverdueMedicationSchedulesJob;
    $job->handle();
    expect($schedule->fresh()->status)->toBe(MedicationScheduleStatus::Pending);

    $setting->update(['value' => 5]);
    $job->handle();
    expect($schedule->fresh()->status)->toBe(MedicationScheduleStatus::Late);
});
