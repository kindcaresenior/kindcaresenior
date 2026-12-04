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
use App\Services\MedicationScheduleGenerator;
use Database\Seeders\PermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    // These tests assume UTC wall-clock times; time zone behavior has its own tests.
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);
    $this->seed(PermissionSeeder::class);

    // Fixed "now" so past/future doses are unambiguous.
    $this->travelTo(now()->setTime(10, 0, 0));

    $this->facility = Facility::factory()->create();
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);

    $this->medication = Medication::factory()->create(['facility_id' => $this->facility->id, 'stock_quantity' => 500]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);

    $this->prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'dose_quantity' => '15.00',
        'start_date' => now()->subDay()->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ]);

    $this->generator = app(MedicationScheduleGenerator::class);

    $this->dose = function (string $status = 'pending', string $at = '20:00', ?string $doseQuantity = '15.00', ?Medication $medication = null) {
        return MedicationSchedule::factory()->create([
            'prescription_id' => $this->prescription->id,
            'resident_id' => $this->resident->id,
            'medication_id' => ($medication ?? $this->medication)->id,
            'dose_quantity' => $doseQuantity,
            'scheduled_at' => now()->setTimeFromTimeString($at),
            'status' => $status,
            'administered_at' => $status === 'administered' ? now() : null,
            'administered_by' => $status === 'administered' ? $this->nurse->id : null,
        ]);
    };

    $this->prescriptionUrl = "/api/residents/{$this->resident->id}/prescriptions/{$this->prescription->id}";
});

// --- Overdue job: conditional pending -> late ---

it('does not turn a dose administered after it was read back into late', function () {
    Event::fake([RecordModified::class, MedicationScheduleOverdue::class]);
    $dose = ($this->dose)('pending', '08:00');
    $stale = MedicationSchedule::with('resident')->find($dose->id);

    // Administered between the job's read and its write.
    MedicationSchedule::whereKey($dose->id)->update([
        'status' => 'administered',
        'administered_at' => now(),
        'administered_by' => $this->nurse->id,
    ]);

    expect((new MarkOverdueMedicationSchedulesJob)->markLate($stale))->toBeFalse();

    expect($dose->fresh()->status)->toBe(MedicationScheduleStatus::Administered);
    Event::assertNotDispatched(RecordModified::class);
    Event::assertNotDispatched(MedicationScheduleOverdue::class);
});

it('marks a still-pending dose as late and dispatches both events', function () {
    Event::fake([RecordModified::class, MedicationScheduleOverdue::class]);
    $dose = ($this->dose)('pending', '08:00');

    expect((new MarkOverdueMedicationSchedulesJob)->markLate(MedicationSchedule::with('resident')->find($dose->id)))->toBeTrue();

    expect($dose->fresh()->status)->toBe(MedicationScheduleStatus::Late);
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === MedicationSchedule::class
        && (string) $e->modelId === (string) $dose->id && $e->userId === null && $e->action === 'update');
    Event::assertDispatched(MedicationScheduleOverdue::class, fn ($e) => $e->medicationScheduleId === $dose->id
        && $e->facilityId === $this->facility->id);
});

it('never touches administered or cancelled doses when the job runs', function (string $status) {
    $dose = ($this->dose)($status, '08:00');

    (new MarkOverdueMedicationSchedulesJob)->handle();

    expect($dose->fresh()->status->value)->toBe($status);
})->with(['administered', 'cancelled']);

it('dispatches the job events only after the outer transaction commits', function () {
    Event::fake([RecordModified::class, MedicationScheduleOverdue::class]);
    $dose = ($this->dose)('pending', '08:00');
    $stale = MedicationSchedule::with('resident')->find($dose->id);

    try {
        DB::transaction(function () use ($stale) {
            (new MarkOverdueMedicationSchedulesJob)->markLate($stale);

            throw new RuntimeException('outer failure');
        });
    } catch (RuntimeException) {
        // expected
    }

    expect($dose->fresh()->status)->toBe(MedicationScheduleStatus::Pending);
    Event::assertNotDispatched(RecordModified::class);
    Event::assertNotDispatched(MedicationScheduleOverdue::class);
});

// --- Sync: conditional delete ---

it('does not delete or audit a dose that was administered after it was read', function () {
    Event::fake([RecordModified::class]);
    $dose = ($this->dose)('pending', '20:00');
    $stale = MedicationSchedule::find($dose->id);

    MedicationSchedule::whereKey($dose->id)->update(['status' => 'administered', 'administered_by' => $this->nurse->id]);

    expect($this->generator->deleteIfStillPending($stale, $this->nurse->id))->toBeFalse();

    expect(MedicationSchedule::find($dose->id))->not->toBeNull()
        ->and($dose->fresh()->status)->toBe(MedicationScheduleStatus::Administered);
    Event::assertNotDispatched(RecordModified::class);
});

it('deletes a still-pending future dose and audits it with the user', function () {
    Event::fake([RecordModified::class]);
    $dose = ($this->dose)('pending', '20:00');

    expect($this->generator->deleteIfStillPending(MedicationSchedule::find($dose->id), $this->nurse->id))->toBeTrue();

    expect(MedicationSchedule::find($dose->id))->toBeNull();
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === MedicationSchedule::class
        && (string) $e->modelId === (string) $dose->id
        && (string) $e->residentId === (string) $this->resident->id
        && (string) $e->userId === (string) $this->nurse->id
        && $e->action === 'delete');
});

it('respects the time boundary: only doses strictly after now are removed', function () {
    $due = ($this->dose)('pending', '10:00');
    $next = ($this->dose)('pending', '10:00:01');

    expect($this->generator->deleteIfStillPending($due))->toBeFalse()
        ->and($this->generator->deleteIfStillPending($next))->toBeTrue();

    expect(MedicationSchedule::find($due->id))->not->toBeNull()
        ->and(MedicationSchedule::find($next->id))->toBeNull();
});

it('re-evaluates the clock at write time instead of reusing the selection instant', function () {
    // The dose at 10:30 was a future candidate when selected at 10:00; by the time
    // of the write the clock has moved past it, so it must be preserved.
    $dose = ($this->dose)('pending', '10:30');
    $this->prescription->update(['status' => 'suspended']);

    $selectedAt = now();
    $this->travelTo(now()->setTime(10, 45));

    $result = $this->generator->syncForPrescription($this->prescription->fresh(), $selectedAt, $this->nurse->id);

    expect($result['removed'])->toBe(0)
        ->and(MedicationSchedule::find($dose->id))->not->toBeNull();
});

// --- Sync: conditional snapshot refresh ---

it('refreshes medication and dose quantity of future pending doses and audits real changes only', function () {
    Event::fake([RecordModified::class]);
    $other = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $changed = ($this->dose)('pending', '20:00', '15.00');
    $this->prescription->update(['medication_id' => $other->id, 'dose_quantity' => '30.00']);

    $result = $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

    expect($result['updated'])->toBe(1)
        ->and($changed->fresh()->medication_id)->toBe($other->id)
        ->and($changed->fresh()->dose_quantity)->toBe('30.00');
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => (string) $e->modelId === (string) $changed->id
        && (string) $e->userId === (string) $this->nurse->id && $e->action === 'update');
});

it('does not update or audit a dose whose values already match', function () {
    Event::fake([RecordModified::class]);
    ($this->dose)('pending', '20:00', '15.00');

    $result = $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

    expect($result['updated'])->toBe(0);
    Event::assertNotDispatched(RecordModified::class);
});

it('clears the dose quantity of future pending doses when the prescription quantity is cleared', function () {
    $dose = ($this->dose)('pending', '20:00', '15.00');
    $this->prescription->update(['dose_quantity' => null]);

    $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

    expect($dose->fresh()->dose_quantity)->toBeNull();
});

it('keeps the recorded values of due, late, administered and cancelled doses', function () {
    $due = ($this->dose)('pending', '09:00', '15.00');
    $late = ($this->dose)('late', '08:00', '15.00');
    $administered = ($this->dose)('administered', '07:00', '15.00');
    $cancelled = ($this->dose)('cancelled', '06:00', '15.00');
    $this->prescription->update(['dose_quantity' => '99.00']);

    $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

    foreach ([$due, $late, $administered, $cancelled] as $dose) {
        expect($dose->fresh()->dose_quantity)->toBe('15.00');
    }
});

it('does not overwrite a dose administered after it was read', function () {
    Event::fake([RecordModified::class]);
    $other = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $dose = ($this->dose)('pending', '20:00', '15.00');
    $stale = MedicationSchedule::find($dose->id);

    MedicationSchedule::whereKey($dose->id)->update(['status' => 'administered', 'administered_by' => $this->nurse->id]);
    $this->prescription->update(['medication_id' => $other->id, 'dose_quantity' => '30.00']);

    expect($this->generator->refreshSnapshotIfStillPending($stale, $this->prescription->fresh(), $this->nurse->id))->toBeFalse();

    expect($dose->fresh()->medication_id)->toBe($this->medication->id)
        ->and($dose->fresh()->dose_quantity)->toBe('15.00');
    Event::assertNotDispatched(RecordModified::class);
});

// --- Sync through the API: audit with the authenticated user ---

it('audits every dose removed or changed by prescription edits with the authenticated user', function () {
    Event::fake([RecordModified::class]);
    $dose = ($this->dose)('pending', '20:00', '15.00');

    $this->actingAs($this->nurse)->patchJson($this->prescriptionUrl, ['dose_quantity' => '25', 'expected_stock_unit' => $this->medication->stock_unit])->assertStatus(200);

    expect($dose->fresh()->dose_quantity)->toBe('25.00');
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === MedicationSchedule::class
        && (string) $e->modelId === (string) $dose->id
        && (string) $e->userId === (string) $this->nurse->id
        && $e->action === 'update');

    $this->actingAs($this->nurse)->patchJson($this->prescriptionUrl, ['status' => 'suspended'])->assertStatus(200);

    expect(MedicationSchedule::find($dose->id))->toBeNull();
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === MedicationSchedule::class
        && (string) $e->modelId === (string) $dose->id
        && (string) $e->userId === (string) $this->nurse->id
        && $e->action === 'delete');
});

it('suspends a prescription whose first dose time comes from the database with seconds', function () {
    // MariaDB and MySQL return TIME columns as HH:MM:SS; SQLite returns what was written.
    Prescription::whereKey($this->prescription->id)->update([
        'frequency_type' => 'fixed',
        'interval_hours' => 12,
        'first_dose_time' => '08:00:00',
    ]);
    $dose = ($this->dose)('pending', '20:00', '15.00');

    $this->actingAs($this->nurse)->patchJson($this->prescriptionUrl, ['status' => 'suspended'])->assertOk();

    $prescription = $this->prescription->fresh();
    expect($prescription->status->value)->toBe('suspended')
        ->and($prescription->frequency_times)->toBe(['08:00', '20:00'])
        ->and(MedicationSchedule::find($dose->id))->toBeNull();
});

it('audits doses removed when the medication is discontinued, with the authenticated user', function () {
    Event::fake([RecordModified::class]);
    $dose = ($this->dose)('pending', '20:00', '15.00');

    $this->actingAs($this->nurse)
        ->putJson("/api/medications/{$this->medication->id}", ['status' => 'discontinued'])
        ->assertStatus(200);

    expect(MedicationSchedule::find($dose->id))->toBeNull();
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === MedicationSchedule::class
        && (string) $e->modelId === (string) $dose->id
        && (string) $e->userId === (string) $this->nurse->id
        && $e->action === 'delete');
});

it('dispatches no sync audit event when the surrounding transaction rolls back', function () {
    Event::fake([RecordModified::class]);
    $dose = ($this->dose)('pending', '20:00', '15.00');
    $this->prescription->update(['status' => 'suspended']);

    try {
        DB::transaction(function () {
            $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

            throw new RuntimeException('outer failure');
        });
    } catch (RuntimeException) {
        // expected
    }

    expect(MedicationSchedule::find($dose->id))->not->toBeNull();
    Event::assertNotDispatched(RecordModified::class);
});

it('does not audit doses the sync creates', function () {
    Event::fake([RecordModified::class]);

    $result = $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

    expect($result['created'])->toBe(1);
    Event::assertNotDispatched(RecordModified::class);
});

// --- Generator tolerant to the unique index ---

it('returns false instead of throwing when the dose already exists', function () {
    $scheduledAt = now()->setTime(20, 0);

    expect($this->generator->createScheduleIfAbsent($this->prescription, $scheduledAt))->toBeTrue()
        ->and($this->generator->createScheduleIfAbsent($this->prescription, $scheduledAt))->toBeFalse();

    expect(MedicationSchedule::where('prescription_id', $this->prescription->id)->count())->toBe(1);
});

it('snapshots medication and dose quantity when creating a dose', function () {
    $this->generator->createScheduleIfAbsent($this->prescription, now()->setTime(20, 0));

    $dose = MedicationSchedule::where('prescription_id', $this->prescription->id)->first();
    expect($dose->medication_id)->toBe($this->medication->id)
        ->and($dose->dose_quantity)->toBe('15.00')
        ->and($dose->status)->toBe(MedicationScheduleStatus::Pending);
});

it('does not duplicate or fail when the daily generation runs twice', function () {
    $first = $this->generator->generateForDate(now());
    $second = $this->generator->generateForDate(now());

    expect($first)->toBe(1)->and($second)->toBe(0)
        ->and(MedicationSchedule::where('prescription_id', $this->prescription->id)->count())->toBe(1);
});

it('keeps the unique (prescription_id, scheduled_at) constraint in the database', function () {
    ($this->dose)('pending', '20:00');

    expect(fn () => DB::table('medication_schedules')->insert([
        'prescription_id' => $this->prescription->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'scheduled_at' => now()->setTime(20, 0),
        'status' => 'pending',
        'created_at' => now(),
        'updated_at' => now(),
    ]))->toThrow(QueryException::class);
});
