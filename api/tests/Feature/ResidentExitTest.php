<?php

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionStatus;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\MedicationLockCoordinator;
use App\Services\MedicationScheduleGenerator;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

// TASK-770: an exit closes the open prescriptions and cancels the doses from
// the exit moment on. Nothing creates a new dose for the resident afterwards.

beforeEach(function () {
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);
    $this->seed(PermissionSeeder::class);
    $this->travelTo(Carbon::parse('2026-11-25 18:00:00', 'UTC'));

    $this->facility = Facility::factory()->create();
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->medication = Medication::factory()->create(['facility_id' => $this->facility->id, 'stock_quantity' => 100]);
    $this->resident = Resident::factory()->create([
        'facility_id' => $this->facility->id, 'admission_date' => '2026-11-01', 'status' => 'active',
    ]);
    $this->prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '08:00',
        'frequency_times' => ['08:00', '12:00', '14:00', '16:00', '20:00'],
        'dose_quantity' => '1.00',
        'start_date' => '2026-11-01',
        'status' => 'active',
    ]);

    $this->dose = fn (string $time, string $status = 'pending', ?Prescription $prescription = null) => MedicationSchedule::factory()->create([
        'prescription_id' => ($prescription ?? $this->prescription)->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'dose_quantity' => '1.00',
        'scheduled_at' => Carbon::parse("2026-11-25 {$time}:00", 'UTC'),
        'status' => $status,
        'administered_at' => $status === 'administered' ? Carbon::parse("2026-11-25 {$time}:00", 'UTC') : null,
        'administered_by' => $status === 'administered' ? $this->nurse->id : null,
    ]);

    $this->leave = fn (string $at = '2026-11-25T14:00', string $status = 'discharged', ?User $as = null) => $this
        ->actingAs($as ?? $this->nurse)
        ->putJson("/api/residents/{$this->resident->id}", ['status' => $status, 'discharged_at' => $at]);
});

it('closes the open prescriptions and cancels the doses from the exit moment, recorded late', function (string $status) {
    Event::fake([RecordModified::class]);
    $suspended = Prescription::factory()->create(['resident_id' => $this->resident->id, 'medication_id' => $this->medication->id, 'status' => 'suspended']);
    $closed = Prescription::factory()->create(['resident_id' => $this->resident->id, 'medication_id' => $this->medication->id, 'status' => 'closed']);
    $given = ($this->dose)('08:00', 'administered');
    $lateBefore = ($this->dose)('12:00', 'late');
    $atExit = ($this->dose)('14:00', 'late');
    $lateAfter = ($this->dose)('16:00', 'late');
    $pendingAfter = ($this->dose)('20:00');

    // Discharged at 14:00, recorded at 18:00.
    ($this->leave)('2026-11-25T14:00', $status)->assertOk();

    expect($this->prescription->fresh()->status)->toBe(PrescriptionStatus::Closed)
        ->and($suspended->fresh()->status)->toBe(PrescriptionStatus::Closed)
        ->and($given->fresh()->status)->toBe(MedicationScheduleStatus::Administered)
        ->and($lateBefore->fresh()->status)->toBe(MedicationScheduleStatus::Late)
        ->and($atExit->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled)
        ->and($lateAfter->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled)
        ->and($pendingAfter->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled);

    foreach ([[Prescription::class, $this->prescription], [Prescription::class, $suspended], [MedicationSchedule::class, $atExit], [MedicationSchedule::class, $lateAfter], [MedicationSchedule::class, $pendingAfter]] as [$model, $record]) {
        Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === $model
            && $e->modelId === (string) $record->id && $e->userId === (string) $this->nurse->id && $e->action === 'update');
    }
    Event::assertDispatchedTimes(RecordModified::class, 5);
    expect($closed->fresh()->updated_at->eq($closed->updated_at))->toBeTrue();
})->with(['discharged', 'transferred', 'deceased']);

it('changes nothing in prescriptions or doses for a status that is not an exit', function () {
    $dose = ($this->dose)('20:00');

    $this->actingAs($this->nurse)->putJson("/api/residents/{$this->resident->id}", ['status' => 'hospitalized'])->assertOk();

    expect($this->prescription->fresh()->status)->toBe(PrescriptionStatus::Active)
        ->and($dose->fresh()->status)->toBe(MedicationScheduleStatus::Pending);
});

it('creates no new dose for the resident through any path after the exit', function () {
    $sos = Prescription::factory()->create([
        'resident_id' => $this->resident->id, 'medication_id' => $this->medication->id,
        'frequency_type' => 'sos', 'frequency_times' => null, 'status' => 'active',
    ]);
    ($this->leave)()->assertOk();
    $generator = app(MedicationScheduleGenerator::class);

    expect($generator->generateForDate(Carbon::parse('2026-11-26')))->toBe(0);
    $this->artisan('medications:generate-schedule', ['--date' => '2026-11-27'])->assertSuccessful();
    // A sync by editing the prescription or changing the medication status.
    $this->actingAs($this->nurse)->putJson("/api/residents/{$this->resident->id}/prescriptions/{$this->prescription->id}", ['instructions' => 'After food'])->assertOk();
    $this->medication->update(['status' => 'discontinued']);
    $this->actingAs(User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]))
        ->putJson("/api/medications/{$this->medication->id}", ['status' => 'active'])->assertOk();
    // The SOS prescription was closed too.
    $this->actingAs($this->nurse)->postJson("/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn")
        ->assertUnprocessable();

    expect(MedicationSchedule::where('resident_id', $this->resident->id)->count())->toBe(0)
        ->and($this->medication->fresh()->stock_quantity)->toEqual(100);
});

it('refuses to create or reactivate a prescription while the resident is out', function () {
    ($this->leave)()->assertOk();

    $this->actingAs($this->nurse)->postJson("/api/residents/{$this->resident->id}/prescriptions", [
        'medication_id' => $this->medication->id, 'dosage' => '1 tablet', 'route' => 'oral',
        'frequency_type' => 'fixed', 'interval_hours' => 24, 'first_dose_time' => '20:00', 'start_date' => '2026-11-25',
    ])->assertConflict()->assertJsonPath('code', 'RESIDENT_DISCHARGED');
    // A suspended prescription created out of band is refused for the resident.
    $suspended = Prescription::factory()->create(['resident_id' => $this->resident->id, 'medication_id' => $this->medication->id, 'status' => 'suspended']);
    $this->actingAs($this->nurse)->putJson("/api/residents/{$this->resident->id}/prescriptions/{$suspended->id}", ['status' => 'active'])
        ->assertConflict()->assertJsonPath('code', 'RESIDENT_DISCHARGED');

    expect($this->resident->prescriptions()->count())->toBe(2)
        ->and($suspended->fresh()->status)->toBe(PrescriptionStatus::Suspended)
        ->and(MedicationSchedule::count())->toBe(0);
});

it('keeps the dose check rules around the exit moment', function () {
    $given = ($this->dose)('08:00', 'administered');
    $before = ($this->dose)('12:00', 'late');
    $after = ($this->dose)('16:00', 'late');
    ($this->leave)()->assertOk();
    $check = fn (MedicationSchedule $dose) => $this->actingAs($this->nurse)
        ->patchJson("/api/medication-schedules/{$dose->id}", ['status' => 'administered']);

    // Before the exit: still checkable, one stock deduction.
    $check($before)->assertOk();
    expect($this->medication->fresh()->stock_quantity)->toEqual(99);
    // Cancelled by the exit: refused, no deduction.
    $check($after)->assertUnprocessable();
    // Administered before the exit was recorded: kept.
    expect($this->medication->fresh()->stock_quantity)->toEqual(99)
        ->and($after->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled)
        ->and($given->fresh()->status)->toBe(MedicationScheduleStatus::Administered);
});

it('generates nothing on return until a new prescription is registered, which follows the usual rule', function () {
    ($this->leave)()->assertOk();

    $this->actingAs($this->nurse)->putJson("/api/residents/{$this->resident->id}", ['status' => 'active'])->assertOk();
    expect(app(MedicationScheduleGenerator::class)->generateForDate(Carbon::parse('2026-11-26')))->toBe(0)
        ->and($this->prescription->fresh()->status)->toBe(PrescriptionStatus::Closed);
    // Closed is final (decision 6A): neither active nor suspended again.
    foreach (['active', 'suspended'] as $status) {
        $this->actingAs($this->nurse)->putJson("/api/residents/{$this->resident->id}/prescriptions/{$this->prescription->id}", ['status' => $status])
            ->assertConflict()->assertJsonPath('code', 'PRESCRIPTION_CLOSED');
    }
    expect($this->prescription->fresh()->status)->toBe(PrescriptionStatus::Closed);

    // Same day: the new prescription gets today's upcoming slot (20:00) only.
    $created = $this->actingAs($this->nurse)->postJson("/api/residents/{$this->resident->id}/prescriptions", [
        'medication_id' => $this->medication->id, 'dosage' => '1 tablet', 'route' => 'oral',
        'frequency_type' => 'fixed', 'interval_hours' => 12, 'first_dose_time' => '08:00', 'start_date' => '2026-11-25',
    ])->assertCreated();
    expect(MedicationSchedule::where('prescription_id', $created->json('data.id'))->pluck('scheduled_at')->map->format('H:i')->all())
        ->toBe(['20:00']);
});

it('cancels from a corrected exit moment and never brings a cancelled dose back', function () {
    $sixteen = ($this->dose)('16:00', 'late');
    $twelve = ($this->dose)('12:00', 'late');
    ($this->leave)('2026-11-25T14:00')->assertOk();

    // Moved later: the cancelled dose stays cancelled. Moved earlier: cancels more.
    ($this->leave)('2026-11-25T17:00')->assertOk();
    expect($sixteen->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled);
    ($this->leave)('2026-11-25T11:00')->assertOk();
    expect($twelve->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled);
});

it('only lets admins and nurses of the same facility register an exit', function () {
    $dose = ($this->dose)('20:00');
    $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $otherFacility = Facility::factory()->create();
    $foreignNurse = User::factory()->withRole('nurse')->create(['facility_id' => $otherFacility->id]);

    ($this->leave)('2026-11-25T14:00', 'discharged', $caregiver)->assertForbidden();
    ($this->leave)('2026-11-25T14:00', 'discharged', $foreignNurse)->assertForbidden();

    expect($this->resident->fresh()->status->value)->toBe('active')
        ->and($this->prescription->fresh()->status)->toBe(PrescriptionStatus::Active)
        ->and($dose->fresh()->status)->toBe(MedicationScheduleStatus::Pending);
});

it('also locks the medication of a dose left from a former medication of the prescription', function () {
    $former = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $dose = ($this->dose)('20:00');
    $dose->update(['medication_id' => $former->id]);

    ($this->leave)()->assertOk();

    expect($dose->fresh()->status)->toBe(MedicationScheduleStatus::Cancelled);
});

it('restarts the exit when a prescription with another medication appears before the lock', function () {
    $other = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $coordinator = new class extends MedicationLockCoordinator
    {
        public int $discoveries = 0;

        public ?Closure $afterFirst = null;

        protected function discoverExitMedicationIds(Closure $prescriptions, Closure $schedules): array
        {
            $ids = parent::discoverExitMedicationIds($prescriptions, $schedules);
            if (++$this->discoveries === 1) {
                ($this->afterFirst)();
            }

            return $ids;
        }
    };
    $late = null;
    $coordinator->afterFirst = function () use ($other, &$late) {
        $late = Prescription::factory()->create(['resident_id' => $this->resident->id, 'medication_id' => $other->id, 'status' => 'active']);
    };
    $this->app->instance(MedicationLockCoordinator::class, $coordinator);

    ($this->leave)()->assertOk();

    expect($coordinator->discoveries)->toBe(2)
        ->and($late->fresh()->status)->toBe(PrescriptionStatus::Closed);
});
