<?php

use App\Enums\StockMovementType;
use App\Events\RecordModified;
use App\Jobs\CheckMedicationStockJob;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\MedicationStockAlert;
use App\Models\MedicationStockMovement;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\MedicationScheduleGenerator;
use App\Services\MedicationStockService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;

beforeEach(function () {
    // These tests assume UTC wall-clock times; time zone behavior has its own tests.
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseB = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityB->id]);

    $this->medication = Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'stock_quantity' => 500,
        'stock_unit' => 'ml',
        'minimum_stock_threshold' => 10,
    ]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);

    $this->prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '08:00',
        'frequency_times' => ['08:00'],
        'dose_quantity' => '15.00',
        'start_date' => now()->subDay()->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ]);

    $this->makeSchedule = function (string $status = 'pending', ?string $doseQuantity = '15.00', array $overrides = []) {
        return MedicationSchedule::factory()->create(array_merge([
            'prescription_id' => $this->prescription->id,
            'resident_id' => $this->resident->id,
            'medication_id' => $this->medication->id,
            'dose_quantity' => $doseQuantity,
            'scheduled_at' => now()->subHour(),
            'status' => $status,
            'administered_at' => $status === 'administered' ? now() : null,
            'administered_by' => $status === 'administered' ? $this->nurseA->id : null,
        ], $overrides));
    };

    $this->patchStatus = fn (MedicationSchedule $schedule, string $status, array $extra = [], ?User $as = null) => $this
        ->actingAs($as ?? $this->nurseA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", array_merge(['status' => $status], $extra));

    $this->stock = fn () => (string) $this->medication->fresh()->stock_quantity;
});

// --- Status transitions ---

it('allows administering or cancelling an open dose', function (string $from, string $to) {
    $schedule = ($this->makeSchedule)($from);

    ($this->patchStatus)($schedule, $to, $to === 'cancelled' ? ['notes' => 'Refused by resident'] : [])
        ->assertStatus(200);

    expect($schedule->fresh()->status->value)->toBe($to);
})->with([
    ['pending', 'administered'],
    ['pending', 'cancelled'],
    ['late', 'administered'],
    ['late', 'cancelled'],
]);

it('rejects every other status transition with a single generic message', function (string $from, string $to) {
    $schedule = ($this->makeSchedule)($from);

    ($this->patchStatus)($schedule, $to, ['notes' => 'x'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['status'])
        ->assertJsonPath('errors.status.0', 'This status change is not allowed for the current schedule status.');

    expect($schedule->fresh()->status->value)->toBe($from);
})->with([
    ['pending', 'pending'],
    ['pending', 'late'],
    ['late', 'late'],
    ['late', 'pending'],
    ['administered', 'administered'],
    ['administered', 'cancelled'],
    ['administered', 'late'],
    ['administered', 'pending'],
    ['cancelled', 'administered'],
    ['cancelled', 'cancelled'],
    ['cancelled', 'late'],
    ['cancelled', 'pending'],
]);

it('reports a forbidden transition as a status error even when the notes are missing', function (string $from) {
    $schedule = ($this->makeSchedule)($from);

    ($this->patchStatus)($schedule, 'cancelled')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['status'])
        ->assertJsonMissingValidationErrors(['notes']);
})->with(['administered', 'cancelled']);

it('requires notes only for an allowed cancellation', function (string $from) {
    $schedule = ($this->makeSchedule)($from);

    ($this->patchStatus)($schedule, 'cancelled')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['notes'])
        ->assertJsonMissingValidationErrors(['status']);

    expect($schedule->fresh()->status->value)->toBe($from);
})->with(['pending', 'late']);

it('never overwrites who administered the dose or when', function () {
    $schedule = ($this->makeSchedule)('pending');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);
    $first = $schedule->fresh();

    $this->travel(5)->minutes();

    ($this->patchStatus)($schedule, 'administered', [], $this->caregiverA)->assertStatus(422);

    $after = $schedule->fresh();
    expect($after->administered_by)->toBe($first->administered_by)
        ->and($after->administered_at->equalTo($first->administered_at))->toBeTrue();
});

// --- Stock deduction ---

it('deducts the dose quantity from stock when a dose is administered', function () {
    $this->freezeTime();
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(($this->stock)())->toBe('485.00');
    $movement = $this->medication->stockMovements()->sole();
    expect($movement->type)->toBe(StockMovementType::DoseDeduction)
        ->and($movement->quantity_before)->toBe('500.00')
        ->and($movement->quantity_change)->toBe('-15.00')
        ->and($movement->quantity_after)->toBe('485.00')
        ->and($movement->requested_quantity)->toBe('15.00')
        ->and($movement->stock_unit)->toBe('ml')
        ->and($movement->resident_name)->toBe($this->resident->name)
        ->and($movement->medication_schedule_id)->toBe($schedule->id)
        ->and($movement->user_id)->toBe($this->nurseA->id)
        ->and($movement->user_name)->toBe($this->nurseA->name)
        ->and($movement->facility_id)->toBe($this->facilityA->id)
        ->and($movement->created_at->toDateTimeString())->toBe(now()->toDateTimeString())
        ->and($movement->lot_number)->toBeNull()
        ->and($movement->storage_location_id)->toBeNull();
});

it('keeps two decimals when deducting fractional quantities', function () {
    $this->medication->update(['stock_quantity' => 10]);
    $schedule = ($this->makeSchedule)('pending', '0.25');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(($this->stock)())->toBe('9.75');
});

it('does not deduct stock when the schedule has no dose quantity', function () {
    $schedule = ($this->makeSchedule)('pending', null);

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(($this->stock)())->toBe('500.00');
    expect($this->medication->stockMovements()->exists())->toBeFalse();
});

it('uses the quantity stored on the schedule, not the current prescription value', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');
    $this->prescription->update(['dose_quantity' => '99.00']);

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(($this->stock)())->toBe('485.00');
});

it('records a shortfall without letting stock go negative or blocking administration', function (int $balance, string $before, string $change) {
    $this->medication->update(['stock_quantity' => $balance]);
    $schedule = ($this->makeSchedule)('pending', '3.00');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(($this->stock)())->toBe('0.00')
        ->and($schedule->fresh()->status->value)->toBe('administered');
    $movement = $this->medication->stockMovements()->sole();
    expect($movement->quantity_before)->toBe($before)
        ->and($movement->quantity_change)->toBe($change)
        ->and($movement->quantity_after)->toBe('0.00')
        ->and($movement->requested_quantity)->toBe('3.00');
})->with([[2, '2.00', '-2.00'], [0, '0.00', '0.00']]);

it('does not deduct stock when the dose is cancelled', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'cancelled', ['notes' => 'Refused'])->assertStatus(200);

    expect(($this->stock)())->toBe('500.00');
});

it('deducts only once when the same dose is administered twice', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);
    ($this->patchStatus)($schedule, 'administered')->assertStatus(422);

    expect(($this->stock)())->toBe('485.00');
    expect($this->medication->stockMovements()->count())->toBe(1);
});

it('does not deduct stock when a rejected transition is attempted', function () {
    $schedule = ($this->makeSchedule)('cancelled', '15.00');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(422);

    expect(($this->stock)())->toBe('500.00');
});

it('skips the deduction when the medication was soft-deleted', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');
    $this->medication->delete();

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(Medication::withTrashed()->find($this->medication->id)->stock_quantity)->toBe('500.00');
});

// --- PRN ---

function sosPrescription(object $test, ?string $doseQuantity = '10.00'): Prescription
{
    return Prescription::factory()->sos()->create([
        'resident_id' => $test->resident->id,
        'medication_id' => $test->medication->id,
        'dose_quantity' => $doseQuantity,
        'status' => 'active',
    ]);
}

it('deducts stock on a PRN administration and stores the quantity on the dose', function () {
    $sos = sosPrescription($this);

    $response = $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn")
        ->assertStatus(201)
        ->assertJsonPath('data.dose_quantity', '10.00');

    expect(($this->stock)())->toBe('490.00');
    $movement = $this->medication->stockMovements()->sole();
    expect($movement->type)->toBe(StockMovementType::DoseDeduction)
        ->and($movement->medication_schedule_id)->toBe($response->json('data.id'))
        ->and($movement->user_id)->toBe($this->caregiverA->id)
        ->and($movement->quantity_change)->toBe('-10.00');
});

it('does not deduct stock on a PRN administration without dose quantity', function () {
    $sos = sosPrescription($this, null);

    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn")
        ->assertStatus(201);

    expect(($this->stock)())->toBe('500.00');
});

it('answers 409 and deducts once when two PRN doses land in the same second', function () {
    $this->travelTo(now()->startOfSecond());
    $sos = sosPrescription($this);
    $url = "/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn";

    $this->actingAs($this->caregiverA)->postJson($url)->assertStatus(201);
    $this->actingAs($this->caregiverA)->postJson($url)
        ->assertStatus(409)
        ->assertJsonPath('message', 'A PRN dose for this prescription was already registered at this time.');

    expect(($this->stock)())->toBe('490.00')
        ->and(MedicationSchedule::where('prescription_id', $sos->id)->count())->toBe(1);
});

it('deducts twice for two PRN doses in different seconds', function () {
    $sos = sosPrescription($this);
    $url = "/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn";

    $this->actingAs($this->caregiverA)->postJson($url)->assertStatus(201);
    $this->travel(2)->seconds();
    $this->actingAs($this->caregiverA)->postJson($url)->assertStatus(201);

    expect(($this->stock)())->toBe('480.00');
});

// --- Snapshot at creation ---

it('copies the prescription dose quantity onto generated schedules', function () {
    $created = app(MedicationScheduleGenerator::class)->generateForDate(now());

    expect($created)->toBe(1);

    $schedule = MedicationSchedule::where('prescription_id', $this->prescription->id)->first();
    expect($schedule->dose_quantity)->toBe('15.00');

    $this->prescription->update(['dose_quantity' => '40.00']);
    expect($schedule->fresh()->dose_quantity)->toBe('15.00');
});

it('leaves the dose quantity null on schedules of prescriptions without one', function () {
    $this->prescription->update(['dose_quantity' => null]);

    app(MedicationScheduleGenerator::class)->generateForDate(now());

    expect(MedicationSchedule::where('prescription_id', $this->prescription->id)->first()->dose_quantity)->toBeNull();
});

// --- Stock alert, queue and audit ---

it('queues the stock alert job only after commit when stock drops to the threshold', function () {
    $this->medication->update(['stock_quantity' => 20]);
    Queue::fake();

    $schedule = ($this->makeSchedule)('pending', '15.00');
    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    Queue::assertPushed(CheckMedicationStockJob::class, fn ($job) => $job->afterCommit === true
        && $job->medicationId === $this->medication->id);
});

it('does not queue the stock alert job when stock stays above the threshold', function () {
    Queue::fake();

    $schedule = ($this->makeSchedule)('pending', '15.00');
    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    Queue::assertNotPushed(CheckMedicationStockJob::class);
});

it('creates the stock alert when the job runs after the deduction', function () {
    $this->medication->update(['stock_quantity' => 20]);

    $schedule = ($this->makeSchedule)('pending', '15.00');
    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    expect(MedicationStockAlert::where('medication_id', $this->medication->id)->where('status', 'active')->count())->toBe(1);
});

it('dispatches audit events for the schedule and for the deducted medication', function () {
    Event::fake([RecordModified::class]);
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === Medication::class
        && (string) $e->modelId === (string) $this->medication->id
        && $e->residentId === null
        && (string) $e->userId === (string) $this->nurseA->id
        && $e->action === 'update');

    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === MedicationSchedule::class
        && (string) $e->modelId === (string) $schedule->id
        && $e->action === 'update');
});

it('does not dispatch a medication audit event when nothing was deducted', function () {
    Event::fake([RecordModified::class]);
    $schedule = ($this->makeSchedule)('pending', null);

    ($this->patchStatus)($schedule, 'administered')->assertStatus(200);

    Event::assertNotDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === Medication::class);
});

it('dispatches nothing when the transition is rejected', function () {
    Event::fake([RecordModified::class]);
    $schedule = ($this->makeSchedule)('administered', '15.00');

    ($this->patchStatus)($schedule, 'cancelled', ['notes' => 'x'])->assertStatus(422);

    Event::assertNotDispatched(RecordModified::class);
});

it('rolls back status, stock, audit events and the alert job when a failure happens after the real deduction', function () {
    Event::fake([RecordModified::class]);
    $this->medication->update(['stock_quantity' => 20]);

    // Real deduction (stock 20 -> 5, crossing the alert threshold), then a failure
    // later in the same transaction.
    $this->app->instance(MedicationStockService::class, new class extends MedicationStockService
    {
        public function deduct(?Medication $lockedMedication, MedicationSchedule $schedule, User $user): bool
        {
            parent::deduct($lockedMedication, $schedule, $user);

            throw new RuntimeException('failure after the real deduction');
        }
    });

    $processed = [];
    Queue::before(function ($event) use (&$processed) {
        $processed[] = $event->job->resolveName();
    });

    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered')->assertStatus(500);

    expect($schedule->fresh()->status->value)->toBe('pending')
        ->and($schedule->fresh()->administered_by)->toBeNull()
        ->and(($this->stock)())->toBe('20.00')
        ->and($processed)->toBe([])
        ->and(MedicationStockAlert::where('medication_id', $this->medication->id)->count())->toBe(0);
    Event::assertNotDispatched(RecordModified::class);
});

it('rolls back a PRN dose, its stock deduction and its side effects on failure after the deduction', function () {
    Event::fake([RecordModified::class]);
    $this->medication->update(['stock_quantity' => 20]);
    $sos = sosPrescription($this, '15.00');

    $this->app->instance(MedicationStockService::class, new class extends MedicationStockService
    {
        public function deduct(?Medication $lockedMedication, MedicationSchedule $schedule, User $user): bool
        {
            parent::deduct($lockedMedication, $schedule, $user);

            throw new RuntimeException('failure after the real deduction');
        }
    });

    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn")
        ->assertStatus(500);

    expect(MedicationSchedule::where('prescription_id', $sos->id)->count())->toBe(0)
        ->and(($this->stock)())->toBe('20.00')
        ->and($this->medication->stockMovements()->exists())->toBeFalse();
    Event::assertNotDispatched(RecordModified::class);
});

it('rolls back an administered or PRN dose if recording its movement fails', function (string $source) {
    Event::fake([RecordModified::class]);
    MedicationStockMovement::creating(fn () => throw new RuntimeException('Movement could not be recorded.'));

    if ($source === 'scheduled') {
        $schedule = ($this->makeSchedule)();
        ($this->patchStatus)($schedule, 'administered')->assertInternalServerError();
        expect($schedule->fresh()->status->value)->toBe('pending')
            ->and($schedule->fresh()->administered_at)->toBeNull()
            ->and($schedule->fresh()->administered_by)->toBeNull();
    } else {
        $sos = sosPrescription($this);
        $this->actingAs($this->caregiverA)
            ->postJson("/api/residents/{$this->resident->id}/prescriptions/{$sos->id}/administer-prn")
            ->assertInternalServerError();
        expect(MedicationSchedule::where('prescription_id', $sos->id)->exists())->toBeFalse();
    }

    expect(($this->stock)())->toBe('500.00')
        ->and($this->medication->stockMovements()->exists())->toBeFalse();
    Event::assertNotDispatched(RecordModified::class);
})->with(['scheduled', 'PRN']);

it('does not even process the stock alert job when an outer transaction rolls back after the deduction', function () {
    // The test queue connection is "sync", which honours ->afterCommit(). Counting
    // rows is not enough: a job that ran inside the transaction would have its
    // writes rolled back too. Queue::before records whether the job was processed
    // at all. (Queue::fake() does not model afterCommit, so it cannot prove this.)
    Event::fake([RecordModified::class]);
    $this->medication->update(['stock_quantity' => 20]);

    $processed = [];
    Queue::before(function ($event) use (&$processed) {
        $processed[] = $event->job->resolveName();
    });

    $service = app(MedicationStockService::class);
    $schedule = ($this->makeSchedule)();

    try {
        DB::transaction(function () use ($service, $schedule) {
            $medication = $service->lockMedication($this->medication->id);
            $service->deduct($medication, $schedule, $this->nurseA);

            throw new RuntimeException('outer failure');
        });
    } catch (RuntimeException) {
        // expected
    }

    expect($processed)->toBe([])
        ->and(($this->stock)())->toBe('20.00')
        ->and(MedicationStockAlert::where('medication_id', $this->medication->id)->count())->toBe(0);
    Event::assertNotDispatched(RecordModified::class);
});

it('creates the stock alert and the audit event once the outer transaction commits', function () {
    Event::fake([RecordModified::class]);
    $this->medication->update(['stock_quantity' => 20]);

    $service = app(MedicationStockService::class);
    $schedule = ($this->makeSchedule)();

    DB::transaction(function () use ($service, $schedule) {
        $medication = $service->lockMedication($this->medication->id);
        $service->deduct($medication, $schedule, $this->nurseA);
    });

    expect(($this->stock)())->toBe('5.00')
        ->and(MedicationStockAlert::where('medication_id', $this->medication->id)->where('status', 'active')->count())->toBe(1);
    Event::assertDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === Medication::class);
});

// --- Authorization and facility isolation ---

it('forbids administering a schedule from another facility and leaves its stock alone', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered', [], $this->nurseB)->assertStatus(403);

    expect(($this->stock)())->toBe('500.00')
        ->and($schedule->fresh()->status->value)->toBe('pending');
});

it('forbids familiar users from administering', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered', [], $this->familiarA)->assertStatus(403);

    expect(($this->stock)())->toBe('500.00');
});

it('lets nurses and caregivers administer', function (string $role) {
    $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
    $schedule = ($this->makeSchedule)('pending', '15.00');

    ($this->patchStatus)($schedule, 'administered', [], $user)->assertStatus(200);
})->with(['nurse', 'caregiver']);

// --- dose_quantity on prescriptions ---

function prescriptionPayload(object $test, array $overrides = []): array
{
    return array_merge([
        'medication_id' => $test->medication->id,
        'expected_stock_unit' => $test->medication->stock_unit,
        'dosage' => '15ml',
        'route' => 'oral',
        'frequency_type' => 'fixed',
        'interval_hours' => 8,
        'first_dose_time' => '08:00',
        'start_date' => now()->toDateString(),
    ], $overrides);
}

it('stores and returns dose_quantity as a two-decimal string', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions", prescriptionPayload($this, ['dose_quantity' => 15]))
        ->assertStatus(201);

    expect($response->json('data.dose_quantity'))->toBe('15.00');
});

it('accepts a null or missing dose_quantity', function (array $extra) {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions", prescriptionPayload($this, $extra))
        ->assertStatus(201)
        ->assertJsonPath('data.dose_quantity', null);
})->with([[[]], [['dose_quantity' => null]]]);

it('rejects invalid dose_quantity values', function (mixed $value) {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions", prescriptionPayload($this, ['dose_quantity' => $value]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['dose_quantity']);
})->with([0, '0.001', -1, 'abc', '100000000.00', '1.234']);

it('accepts the smallest and the largest allowed dose_quantity', function (string $value) {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions", prescriptionPayload($this, ['dose_quantity' => $value]))
        ->assertStatus(201);
})->with(['0.01', '99999999.99']);

it('accepts dose_quantity on SOS prescriptions', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->resident->id}/prescriptions", [
            'medication_id' => $this->medication->id,
            'dosage' => '10ml',
            'dose_quantity' => '10',
            'expected_stock_unit' => $this->medication->stock_unit,
            'route' => 'oral',
            'frequency_type' => 'sos',
            'start_date' => now()->toDateString(),
        ])
        ->assertStatus(201)
        ->assertJsonPath('data.dose_quantity', '10.00');
});

it('updates and clears dose_quantity on a prescription', function () {
    $url = "/api/residents/{$this->resident->id}/prescriptions/{$this->prescription->id}";

    $this->actingAs($this->nurseA)->patchJson($url, ['dose_quantity' => '20', 'expected_stock_unit' => $this->medication->stock_unit])
        ->assertStatus(200)
        ->assertJsonPath('data.dose_quantity', '20.00');

    $this->actingAs($this->nurseA)->patchJson($url, ['dose_quantity' => null])
        ->assertStatus(200)
        ->assertJsonPath('data.dose_quantity', null);
});

it('exposes dose_quantity on the schedule resource', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00');

    $this->actingAs($this->nurseA)
        ->getJson('/api/medication-schedules?date='.$schedule->scheduled_at->toDateString())
        ->assertStatus(200)
        ->assertJsonPath('data.0.dose_quantity', '15.00');
});

it('rejects an early administration without changing stock, status or audit and accepts the exact configured boundary', function () {
    $this->travelTo(now()->startOfSecond());
    SystemSetting::create(['key' => 'medication_early_minutes', 'value' => 15]);
    $schedule = ($this->makeSchedule)('pending', '15.00', ['scheduled_at' => now()->addMinutes(15)->addSecond()]);
    Event::fake([RecordModified::class]);

    ($this->patchStatus)($schedule, 'administered')
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status')
        ->assertJsonPath('code', 'dose_too_early')
        ->assertJsonPath('early_minutes', 15)
        ->assertJsonPath('scheduled_at', $schedule->scheduled_at->toISO8601String())
        ->assertJsonPath('administrable_at', $schedule->scheduled_at->copy()->subMinutes(15)->toISO8601String());
    expect($schedule->fresh()->status->value)->toBe('pending');
    expect(($this->stock)())->toBe('500.00');
    Event::assertNotDispatched(RecordModified::class);

    $this->travel(1)->seconds();
    ($this->patchStatus)($schedule, 'administered')->assertOk();
    expect(($this->stock)())->toBe('485.00');
});

it('allows cancellation of a future dose', function () {
    $schedule = ($this->makeSchedule)('pending', '15.00', ['scheduled_at' => now()->addDay()]);
    ($this->patchStatus)($schedule, 'cancelled', ['notes' => 'Cancelled'])->assertOk();
    expect(($this->stock)())->toBe('500.00');
});

it('uses a changed administration window on the next request', function () {
    $this->travelTo(now()->startOfSecond());
    $setting = SystemSetting::create(['key' => 'medication_early_minutes', 'value' => 5]);
    $schedule = ($this->makeSchedule)('pending', '15.00', ['scheduled_at' => now()->addMinutes(10)]);

    ($this->patchStatus)($schedule, 'administered')->assertUnprocessable();
    $setting->update(['value' => 10]);
    ($this->patchStatus)($schedule, 'administered')->assertOk();
    expect(($this->stock)())->toBe('485.00');
});

it('refuses an early administration by default when no setting is saved', function () {
    $this->travelTo(now()->startOfSecond());
    $schedule = ($this->makeSchedule)('pending', '15.00', ['scheduled_at' => now()->addMinutes(31)]);

    ($this->patchStatus)($schedule, 'administered')->assertUnprocessable()->assertJsonPath('early_minutes', 30);

    $this->travel(1)->minutes();
    ($this->patchStatus)($schedule, 'administered')->assertOk();
});
