<?php

use App\Events\RecordModified;
use App\Exceptions\DoseQuantityReviewRequired;
use App\Exceptions\MedicationDataChanged;
use App\Exceptions\MedicationNotEligible;
use App\Exceptions\PrnNotAllowed;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\MedicationAdministrationService;
use App\Services\MedicationLockCoordinator;
use App\Services\MedicationScheduleGenerator;
use App\Services\PrescriptionWriteService;
use App\Services\SystemSettingsService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    // These tests assume UTC wall-clock times; time zone behavior has its own tests.
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);
    $this->seed(PermissionSeeder::class);
    $this->travelTo(now()->setTime(10, 0, 0));

    $this->facility = Facility::factory()->create();
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);

    $this->ml = Medication::factory()->create(['facility_id' => $this->facility->id, 'stock_unit' => 'ml', 'stock_quantity' => 500]);
    $this->tablets = Medication::factory()->create(['facility_id' => $this->facility->id, 'stock_unit' => 'tablet', 'stock_quantity' => 100]);

    $this->newPrescription = fn (array $overrides = []) => Prescription::factory()->create(array_merge([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->ml->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'dose_quantity' => '15.00',
        'start_date' => now()->subDay()->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ], $overrides));

    $this->dose = fn (Prescription $p, string $status = 'pending', ?string $quantity = '15.00', string $at = '20:00') => MedicationSchedule::factory()->create([
        'prescription_id' => $p->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $p->medication_id,
        'dose_quantity' => $quantity,
        'scheduled_at' => now()->setTimeFromTimeString($at),
        'status' => $status,
    ]);

    $this->url = fn (Prescription $p) => "/api/residents/{$this->resident->id}/prescriptions/{$p->id}";
    $this->storeUrl = "/api/residents/{$this->resident->id}/prescriptions";
    $this->payload = fn (array $o = []) => array_merge([
        'medication_id' => $this->ml->id,
        'dosage' => '15ml',
        'route' => 'oral',
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'start_date' => now()->toDateString(),
    ], $o);
});

// --- Stock unit freeze ---

it('blocks a stock unit change while a prescription carries a dose quantity', function () {
    ($this->newPrescription)();

    $this->actingAs($this->nurse)->putJson("/api/medications/{$this->ml->id}", ['stock_unit' => 'bottle'])
        ->assertStatus(422)
        ->assertJsonPath('errors.stock_unit.0', 'The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity.');

    expect($this->ml->fresh()->stock_unit)->toBe('ml');
});

it('blocks a stock unit change while an open dose carries a quantity, even without a prescription quantity', function (string $status) {
    $p = ($this->newPrescription)(['dose_quantity' => null]);
    ($this->dose)($p, $status, '15.00');

    $this->actingAs($this->nurse)->putJson("/api/medications/{$this->ml->id}", ['stock_unit' => 'bottle'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['stock_unit']);
})->with(['pending', 'late']);

it('allows a stock unit change once the quantities are cleared or only history remains', function () {
    $p = ($this->newPrescription)(['dose_quantity' => null]);
    ($this->dose)($p, 'administered', '15.00', '08:00');
    ($this->dose)($p, 'cancelled', '15.00', '07:00');
    ($this->dose)($p, 'pending', null, '20:00');

    $this->actingAs($this->nurse)->putJson("/api/medications/{$this->ml->id}", ['stock_unit' => 'bottle'])
        ->assertStatus(200);

    expect($this->ml->fresh()->stock_unit)->toBe('bottle');
});

it('ignores soft-deleted prescriptions when freezing the unit', function () {
    ($this->newPrescription)()->delete();

    $this->actingAs($this->nurse)->putJson("/api/medications/{$this->ml->id}", ['stock_unit' => 'bottle'])
        ->assertStatus(200);
});

it('accepts resending the same stock unit even with quantities in place', function () {
    ($this->newPrescription)();

    $this->actingAs($this->nurse)->putJson("/api/medications/{$this->ml->id}", ['stock_unit' => 'ml', 'dosage' => '10mg'])
        ->assertStatus(200);
});

// --- expected_stock_unit ---

it('requires expected_stock_unit when a dose quantity is sent', function () {
    $this->actingAs($this->nurse)->postJson($this->storeUrl, ($this->payload)(['dose_quantity' => 15]))
        ->assertStatus(422)->assertJsonValidationErrors(['expected_stock_unit']);

    $p = ($this->newPrescription)();
    $this->actingAs($this->nurse)->patchJson(($this->url)($p), ['dose_quantity' => 20])
        ->assertStatus(422)->assertJsonValidationErrors(['expected_stock_unit']);
});

it('does not require expected_stock_unit for a null or omitted quantity', function () {
    $this->actingAs($this->nurse)->postJson($this->storeUrl, ($this->payload)(['dose_quantity' => null]))->assertStatus(201);
    $this->actingAs($this->nurse)->postJson($this->storeUrl, ($this->payload)(['first_dose_time' => '09:00']))->assertStatus(201);

    $p = ($this->newPrescription)();
    $this->actingAs($this->nurse)->patchJson(($this->url)($p), ['instructions' => 'With food'])->assertStatus(200);

    expect($p->fresh()->dose_quantity)->toBe('15.00');
});

it('answers 409 and writes nothing when the unit the client reviewed is outdated', function () {
    $response = $this->actingAs($this->nurse)
        ->postJson($this->storeUrl, ($this->payload)(['dose_quantity' => 15, 'expected_stock_unit' => 'tablet']))
        ->assertStatus(409)
        ->assertJsonPath('message', 'The stock unit changed. Reload the medication and review the quantity.');

    expect(Prescription::count())->toBe(0)
        ->and(MedicationSchedule::count())->toBe(0);

    $p = ($this->newPrescription)();
    $this->actingAs($this->nurse)
        ->patchJson(($this->url)($p), ['dose_quantity' => 99, 'instructions' => 'x', 'expected_stock_unit' => 'tablet'])
        ->assertStatus(409);

    expect($p->fresh()->dose_quantity)->toBe('15.00')
        ->and($p->fresh()->instructions)->not->toBe('x');
});

it('stores the quantity when the reviewed unit matches and never persists the unit', function () {
    $response = $this->actingAs($this->nurse)
        ->postJson($this->storeUrl, ($this->payload)(['dose_quantity' => 15, 'expected_stock_unit' => 'ml']))
        ->assertStatus(201);

    expect($response->json('data.dose_quantity'))->toBe('15.00')
        ->and($response->json('data'))->not->toHaveKey('expected_stock_unit')
        ->and(Schema::hasColumn('prescriptions', 'expected_stock_unit'))->toBeFalse();
});

// --- Changing the medication of a prescription ---

it('requires the quantity to be reviewed when the medication changes', function () {
    $p = ($this->newPrescription)();

    $this->actingAs($this->nurse)->patchJson(($this->url)($p), ['medication_id' => $this->tablets->id])
        ->assertStatus(422)
        ->assertJsonPath('errors.dose_quantity.0', 'The dose quantity must be reviewed when the medication changes.');

    expect($p->fresh()->medication_id)->toBe($this->ml->id)
        ->and($p->fresh()->dose_quantity)->toBe('15.00');
});

it('accepts a medication change when the quantity is explicitly cleared or restated in the new unit', function () {
    $p = ($this->newPrescription)();

    $this->actingAs($this->nurse)->patchJson(($this->url)($p), ['medication_id' => $this->tablets->id, 'dose_quantity' => null])
        ->assertStatus(200);
    expect($p->fresh()->medication_id)->toBe($this->tablets->id)->and($p->fresh()->dose_quantity)->toBeNull();

    $q = ($this->newPrescription)();
    $this->actingAs($this->nurse)->patchJson(($this->url)($q), ['medication_id' => $this->tablets->id, 'dose_quantity' => 2, 'expected_stock_unit' => 'tablet'])
        ->assertStatus(200);
    expect($q->fresh()->dose_quantity)->toBe('2.00');

    $r = ($this->newPrescription)();
    $this->actingAs($this->nurse)->patchJson(($this->url)($r), ['medication_id' => $this->tablets->id, 'dose_quantity' => 2, 'expected_stock_unit' => 'ml'])
        ->assertStatus(409);
    expect($r->fresh()->medication_id)->toBe($this->ml->id);
});

it('does not demand a quantity decision when the prescription has none', function () {
    $p = ($this->newPrescription)(['dose_quantity' => null]);

    $this->actingAs($this->nurse)->patchJson(($this->url)($p), ['medication_id' => $this->tablets->id])->assertStatus(200);
});

it('rechecks medication eligibility under lock', function () {
    $p = ($this->newPrescription)();
    $discontinued = Medication::factory()->discontinued()->create(['facility_id' => $this->facility->id]);
    $otherFacility = Medication::factory()->create(['facility_id' => Facility::factory()->create()->id]);
    $service = app(PrescriptionWriteService::class);

    foreach ([$discontinued, $otherFacility] as $medication) {
        expect(fn () => $service->update($p, ['medication_id' => $medication->id, 'dose_quantity' => null], $this->nurse))
            ->toThrow(MedicationNotEligible::class);
    }

    $deleted = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $deleted->delete();
    expect(fn () => $service->create($this->resident, [
        'medication_id' => $deleted->id, 'dosage' => '1', 'route' => 'oral', 'frequency_type' => 'sos', 'start_date' => now()->toDateString(),
    ], $this->nurse))->toThrow(MedicationNotEligible::class);
});

it('review error is a domain exception when the service is called directly', function () {
    $p = ($this->newPrescription)();

    expect(fn () => app(PrescriptionWriteService::class)->update($p, ['medication_id' => $this->tablets->id], $this->nurse))
        ->toThrow(DoseQuantityReviewRequired::class);
});

// --- One transaction: a sync failure undoes the write ---

it('undoes the prescription write when the schedule sync fails', function () {
    $this->app->instance(MedicationScheduleGenerator::class, new class(app(MedicationLockCoordinator::class), app(SystemSettingsService::class)) extends MedicationScheduleGenerator
    {
        public function syncForPrescription(Prescription $prescription, ?Carbon\Carbon $now = null, ?int $userId = null): array
        {
            throw new RuntimeException('sync failed');
        }
    });
    Event::fake([RecordModified::class]);

    $this->actingAs($this->nurse)->postJson($this->storeUrl, ($this->payload)())->assertStatus(500);
    expect(Prescription::count())->toBe(0);

    $p = ($this->newPrescription)();
    $this->actingAs($this->nurse)->patchJson(($this->url)($p), ['instructions' => 'changed'])->assertStatus(500);
    expect($p->fresh()->instructions)->not->toBe('changed');

    $this->actingAs($this->nurse)->deleteJson(($this->url)($p))->assertStatus(500);
    expect(Prescription::find($p->id))->not->toBeNull();

    Event::assertNotDispatched(RecordModified::class, fn (RecordModified $e) => $e->modelClass === Prescription::class);
});

it('undoes the medication update when the schedule sync fails', function () {
    $this->app->instance(MedicationScheduleGenerator::class, new class(app(MedicationLockCoordinator::class), app(SystemSettingsService::class)) extends MedicationScheduleGenerator
    {
        public function syncForMedication(Medication $medication, ?Carbon\Carbon $now = null, ?int $userId = null): void
        {
            throw new RuntimeException('sync failed');
        }
    });

    $this->actingAs($this->nurse)->putJson("/api/medications/{$this->ml->id}", ['status' => 'discontinued'])->assertStatus(500);

    expect($this->ml->fresh()->status->value)->toBe('active');
});

// --- Lock order and restart ---

it('locks medications in ascending id order and before the prescription', function () {
    $low = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $high = Medication::factory()->create(['facility_id' => $this->facility->id]);
    expect($low->id)->toBeLessThan($high->id);

    $p = ($this->newPrescription)(['medication_id' => $high->id, 'dose_quantity' => null]);
    $queries = [];
    DB::listen(function ($q) use (&$queries) {
        $queries[] = ['sql' => $q->sql, 'bindings' => $q->bindings];
    });

    app(PrescriptionWriteService::class)->update($p, ['medication_id' => $low->id], $this->nurse);

    $medicationLock = collect($queries)->search(fn ($q) => str_contains($q['sql'], 'from "medications"') && str_contains($q['sql'], 'order by "id"'));
    $prescriptionLock = collect($queries)->search(fn ($q) => str_contains($q['sql'], 'from "prescriptions"') && str_starts_with($q['sql'], 'select *') && str_contains($q['sql'], 'limit 1'));

    expect($medicationLock)->not->toBeFalse()
        ->and($prescriptionLock)->not->toBeFalse()
        ->and($medicationLock)->toBeLessThan($prescriptionLock)
        ->and($queries[$medicationLock]['bindings'])->toBe([$low->id, $high->id]);
});

it('restarts the transaction with the current ids when the medication changed between discovery and lock', function () {
    $p = ($this->newPrescription)(['dose_quantity' => null]);
    $coordinator = new class extends MedicationLockCoordinator
    {
        public int $discoveries = 0;

        public int $staleId = 0;

        protected function discoverMedicationId(int $prescriptionId): int
        {
            return ++$this->discoveries === 1 ? $this->staleId : parent::discoverMedicationId($prescriptionId);
        }
    };
    $coordinator->staleId = $this->tablets->id;

    $seen = $coordinator->withPrescription($p->id, [], fn (Prescription $locked, $medications) => [$locked->medication_id, $medications->keys()->all()]);

    expect($coordinator->discoveries)->toBe(2)
        ->and($seen[0])->toBe($this->ml->id)
        ->and($seen[1])->toContain($this->ml->id);
});

it('answers 409 when the ids keep changing and never locks out of order', function () {
    $p = ($this->newPrescription)(['dose_quantity' => null]);
    $coordinator = new class extends MedicationLockCoordinator
    {
        public int $discoveries = 0;

        public int $staleId = 0;

        protected function discoverMedicationId(int $prescriptionId): int
        {
            $this->discoveries++;

            return $this->staleId;
        }
    };
    $coordinator->staleId = $this->tablets->id;

    expect(fn () => $coordinator->withPrescription($p->id, [], fn () => 'never reached'))->toThrow(MedicationDataChanged::class);
    expect($coordinator->discoveries)->toBe(3);
});

// --- PRN and the daily generator re-read the prescription under lock ---

it('copies the quantity of the locked prescription on a PRN dose, not the one the route loaded', function () {
    $sos = Prescription::factory()->sos()->create([
        'resident_id' => $this->resident->id, 'medication_id' => $this->ml->id, 'dose_quantity' => '10.00', 'status' => 'active',
    ]);
    $stale = Prescription::find($sos->id);
    $sos->update(['dose_quantity' => '20.00']);

    $dose = app(MedicationAdministrationService::class)->administerPrn($stale, $this->nurse, null);

    expect($dose->dose_quantity)->toBe('20.00')
        ->and((string) $this->ml->fresh()->stock_quantity)->toBe('480.00');
});

it('refuses a PRN dose when the prescription was suspended after the route loaded it', function () {
    $sos = Prescription::factory()->sos()->create([
        'resident_id' => $this->resident->id, 'medication_id' => $this->ml->id, 'dose_quantity' => '10.00', 'status' => 'active',
    ]);
    $stale = Prescription::find($sos->id);
    $sos->update(['status' => 'suspended']);

    expect(fn () => app(MedicationAdministrationService::class)->administerPrn($stale, $this->nurse, null))
        ->toThrow(PrnNotAllowed::class);

    expect(MedicationSchedule::count())->toBe(0)
        ->and((string) $this->ml->fresh()->stock_quantity)->toBe('500.00');
});

it('lets the daily generation re-check the prescription under lock', function () {
    $p = ($this->newPrescription)(['dose_quantity' => '15.00']);

    // Edit the prescription after the generator picked its candidates but before it locks.
    $coordinator = new class extends MedicationLockCoordinator
    {
        public ?Closure $afterCandidates = null;

        protected function discoverMedicationId(int $prescriptionId): int
        {
            if ($this->afterCandidates) {
                ($this->afterCandidates)();
                $this->afterCandidates = null;
            }

            return parent::discoverMedicationId($prescriptionId);
        }
    };
    $coordinator->afterCandidates = fn () => $p->update(['status' => 'suspended']);

    $created = (new MedicationScheduleGenerator($coordinator, app(SystemSettingsService::class)))->generateForDate(now());

    expect($created)->toBe(0)
        ->and(MedicationSchedule::count())->toBe(0);
});

it('creates the daily doses with the quantity read under lock', function () {
    $p = ($this->newPrescription)(['dose_quantity' => '15.00']);

    $coordinator = new class extends MedicationLockCoordinator
    {
        public ?Closure $afterCandidates = null;

        protected function discoverMedicationId(int $prescriptionId): int
        {
            if ($this->afterCandidates) {
                ($this->afterCandidates)();
                $this->afterCandidates = null;
            }

            return parent::discoverMedicationId($prescriptionId);
        }
    };
    $coordinator->afterCandidates = fn () => $p->update(['dose_quantity' => '40.00']);

    (new MedicationScheduleGenerator($coordinator, app(SystemSettingsService::class)))->generateForDate(now());

    expect(MedicationSchedule::where('prescription_id', $p->id)->first()->dose_quantity)->toBe('40.00');
});
