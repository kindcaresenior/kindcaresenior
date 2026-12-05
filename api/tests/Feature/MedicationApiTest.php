<?php

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\MedicationStockAlert;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\StorageLocation;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->medicationA = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->medicationB = Medication::factory()->create(['facility_id' => $this->facilityB->id]);
});

it('admin of facility A lists facility A medications', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('nurse of facility A lists facility A medications', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/medications');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('caregiver of facility A lists facility A medications', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/medications');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('family member of facility A does NOT list medications (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/medications');

    $response->assertStatus(403);
});

it('index filters by status', function () {
    Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'status' => MedicationStatus::Discontinued,
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications?status='.MedicationStatus::Discontinued->value);

    $response->assertStatus(200);
    $body = $response->json('data');
    expect(collect($body)->every(fn ($m) => $m['status'] === MedicationStatus::Discontinued->value))->toBeTrue();
});

it('index filters by search on name, active ingredient or dosage', function () {
    $target = Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Losartana Potássica 50mg',
        'active_ingredient' => 'Losartana Potássica',
        'dosage' => '50 mg',
    ]);
    $byIngredient = Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Cozaar 50',
        'active_ingredient' => 'Losartana Potássica',
    ]);
    Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Dipirona 1g',
        'active_ingredient' => 'Dipirona',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications?search=losartana');

    $response->assertStatus(200);
    $names = collect($response->json('data'))->pluck('name');
    expect($names)->toContain($target->name)
        ->and($names)->toContain($byIngredient->name)
        ->and($names)->not->toContain('Dipirona 1g');
});

it('admin of facility A does NOT list facility B medications (isolation on index)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertStatus(200);
    $ids = collect($response->json('data'))->pluck('id')->toArray();
    expect($ids)->not->toContain($this->medicationB->id);
});

it('admin of facility A creates medication in facility A', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    $payload = [
        'name' => 'Losartana 50mg',
        'active_ingredient' => 'Losartana potássica',
        'form' => MedicationForm::Oral->value,
        'stock_quantity' => 120,
        'stock_unit' => 'comprimidos',
        'minimum_stock_threshold' => 30,
        'lot_number' => 'LT-1',
        'expiration_date' => '2028-01-31',
        'storage_location_id' => $location->id,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => 'Losartana 50mg', 'facility_id' => $this->facilityA->id]);
});

it('nurse of facility A creates medication in facility A', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    $payload = [
        'name' => 'Dipirona 1g',
        'form' => MedicationForm::Oral->value,
        'stock_quantity' => 50,
        'lot_number' => 'LT-2',
        'expiration_date' => '2028-01-31',
        'storage_location_id' => $location->id,
    ];

    $response = $this->actingAs($this->nurseA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('caregiver of facility A does NOT create medication (403)', function () {
    $payload = ['name' => 'Paracetamol 750mg', 'form' => MedicationForm::Oral->value];

    $response = $this->actingAs($this->caregiverA)->postJson('/api/medications', $payload);

    $response->assertStatus(403);
});

it('family member of facility A does NOT create medication (403)', function () {
    $payload = ['name' => 'Paracetamol 750mg', 'form' => MedicationForm::Oral->value];

    $response = $this->actingAs($this->familiar)->postJson('/api/medications', $payload);

    $response->assertStatus(403);
});

it('sending a different facility_id in the payload is IGNORED', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'facility_id' => $this->facilityB->id,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('creates medication with the new extended fields', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    $payload = [
        'stock_quantity' => 10,
        'storage_location_id' => $location->id,
        'name' => 'Losartana Potássica 50mg',
        'form' => MedicationForm::Oral->value,
        'dosage' => '50mg',
        'storage_conditions' => 'ambient',
        'lot_number' => 'LT-2026-001',
        'expiration_date' => '2027-12-31',
        'prescription_type' => 'special_control',
        'instructions' => 'Administrar com alimentos.',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'name' => 'Losartana Potássica 50mg',
            'facility_id' => $this->facilityA->id,
            'dosage' => '50mg',
            'storage_conditions' => 'ambient',
            'lot_number' => 'LT-2026-001',
            'expiration_date' => '2027-12-31',
            'prescription_type' => 'special_control',
            'instructions' => 'Administrar com alimentos.',
        ]);
});

it('creates medication with null new fields when absent', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Dipirona 1g',
        'form' => MedicationForm::Oral->value,
    ]);

    $response->assertStatus(201)->assertJsonFragment([
        'dosage' => null,
        'storage_conditions' => null,
        'lot_number' => null,
        'expiration_date' => null,
        'prescription_type' => null,
        'instructions' => null,
    ]);
});

it('invalid expiration_date is rejected (422)', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'expiration_date' => 'not-a-date',
        'stock_quantity' => 5,
    ]);

    $response->assertStatus(422);
});

it('instructions above the limit are rejected (422)', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'instructions' => str_repeat('a', 1001),
    ]);

    $response->assertStatus(422);
});

it('admin of facility A updates the new extended fields', function () {
    $payload = [
        'dosage' => '100mg',
        'storage_conditions' => 'refrigerated',
        'lot_number' => 'LT-2026-099',
        'expiration_date' => '2028-06-30',
        'prescription_type' => 'antimicrobial',
        'instructions' => 'Checar função renal previamente.',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment([
        'dosage' => '100mg',
        'storage_conditions' => 'refrigerated',
        'lot_number' => 'LT-2026-099',
        'expiration_date' => '2028-06-30',
        'prescription_type' => 'antimicrobial',
        'instructions' => 'Checar função renal previamente.',
    ]);
});

it('resources serialize the new fields on show', function () {
    $medication = Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'dosage' => '20 gotas/ml',
        'storage_conditions' => 'protect_light',
        'lot_number' => 'LT-2026-777',
        'expiration_date' => '2029-01-15',
        'prescription_type' => 'standard',
        'instructions' => 'Agitar antes de usar.',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications/'.$medication->id);

    $response->assertStatus(200)->assertJsonFragment([
        'dosage' => '20 gotas/ml',
        'storage_conditions' => 'protect_light',
        'lot_number' => 'LT-2026-777',
        'expiration_date' => '2029-01-15',
        'prescription_type' => 'standard',
        'instructions' => 'Agitar antes de usar.',
    ]);
});

it('missing required fields return 422', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', []);

    $response->assertStatus(422);
});

it('negative stock_quantity is rejected (422)', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'stock_quantity' => -10,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(422);
});

it('negative minimum_stock_threshold is rejected (422)', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'minimum_stock_threshold' => -5,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(422);
});

it('invalid form is rejected (422)', function () {
    $payload = ['name' => 'Losartana 50mg', 'form' => 'sublingue'];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(422);
});

it('admin of facility A views facility A medication', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('nurse of facility A views facility A medication', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);
});

it('caregiver of facility A views facility A medication', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);
});

it('family member does NOT view medication (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('admin of facility A does NOT view facility B medication (403)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications/'.$this->medicationB->id);

    $response->assertStatus(403);
});

it('admin of facility A updates facility A medication', function () {
    $payload = [
        'name' => 'Losartana 50mg Atualizado',
        'stock_quantity' => 200,
        'expected_stock_quantity' => $this->medicationA->stock_quantity,
        'expected_stock_unit' => $this->medicationA->stock_unit,
        'status' => MedicationStatus::Discontinued->value,
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Losartana 50mg Atualizado', 'status' => MedicationStatus::Discontinued->value]);
});

it('nurse of facility A updates facility A medication', function () {
    $payload = ['name' => 'Dipirona Atualizada'];

    $response = $this->actingAs($this->nurseA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'Dipirona Atualizada']);
});

it('caregiver does NOT update medication (403)', function () {
    $payload = ['name' => 'Hackeado'];

    $response = $this->actingAs($this->caregiverA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(403);
});

it('family member does NOT update medication (403)', function () {
    $payload = ['name' => 'Hackeado'];

    $response = $this->actingAs($this->familiar)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(403);
});

it('sending facility_id in the update payload is IGNORED', function () {
    $payload = ['name' => 'Nome Atualizado', 'facility_id' => $this->facilityB->id];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['facility_id' => $this->medicationA->facility_id]);
});

it('admin of facility A does NOT update facility B medication (403)', function () {
    $payload = ['name' => 'Hacked'];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationB->id, $payload);

    $response->assertStatus(403);
});

it('admin of facility A soft deletes facility A medication', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);

    $response = $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertDontSee($this->medicationA->name);
});

it('does NOT delete active medication (422)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Active->value]);

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(422)
        ->assertJsonValidationErrors(['status']);

    expect(Medication::find($this->medicationA->id))->not->toBeNull();
});

it('does NOT delete discontinued medication with associated prescription (422)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);
    Prescription::factory()->create([
        'resident_id' => Resident::factory()->create(['facility_id' => $this->facilityA->id])->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(422)
        ->assertJsonValidationErrors(['medication']);

    expect(Medication::find($this->medicationA->id))->not->toBeNull();
});

it('does NOT delete discontinued medication whose prescription was already deleted (422)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);
    Prescription::factory()->create([
        'resident_id' => Resident::factory()->create(['facility_id' => $this->facilityA->id])->id,
        'medication_id' => $this->medicationA->id,
    ])->delete();

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(422);
});

it('does NOT delete discontinued medication with associated schedule (422)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);
    $resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $prescription = Prescription::factory()->create([
        'resident_id' => $resident->id,
        'medication_id' => Medication::factory()->create(['facility_id' => $this->facilityA->id])->id,
    ]);
    MedicationSchedule::factory()->create([
        'prescription_id' => $prescription->id,
        'resident_id' => $resident->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(422);
});

it('deletion resolves active stock alerts of the medication', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);
    $alert = MedicationStockAlert::create([
        'medication_id' => $this->medicationA->id,
        'facility_id' => $this->facilityA->id,
        'triggered_at' => now(),
        'status' => 'active',
        'stock_at_trigger' => 0,
    ]);

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(200);

    expect($alert->refresh()->status)->toBe('resolved');
});

it('nurse cannot soft delete (403)', function () {
    $response = $this->actingAs($this->nurseA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('caregiver cannot soft delete (403)', function () {
    $response = $this->actingAs($this->caregiverA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('family member cannot soft delete (403)', function () {
    $response = $this->actingAs($this->familiar)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('admin of facility A does NOT delete facility B medication (403)', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationB->id);

    $response->assertStatus(403);
});

it('creating/updating medication with new fields dispatches audit events', function () {
    Event::fake();

    $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'dosage' => '50mg',
    ])->assertStatus(201);

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->action === 'create');

    Event::fake();
    $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_conditions' => 'refrigerated',
    ])->assertStatus(200);

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->action === 'update');

    Event::fake();
    $this->actingAs($this->adminA)->getJson('/api/medications')->assertStatus(200);

    Event::assertDispatched(RecordAccessed::class);
});

it('admin of facility A cannot use facility B storage_location when creating medication', function () {
    $storageLocationB = StorageLocation::factory()->create(['facility_id' => $this->facilityB->id]);

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Medicamento Teste',
        'stock_quantity' => 5,
        'lot_number' => 'LT-1',
        'expiration_date' => '2028-01-31',
        'storage_location_id' => $storageLocationB->id,
    ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['storage_location_id']);
});

it('admin of facility A cannot use facility B storage_location when updating medication', function () {
    $storageLocationB = StorageLocation::factory()->create(['facility_id' => $this->facilityB->id]);

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_location_id' => $storageLocationB->id,
    ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['storage_location_id']);
});

it('updating a medication cannot move it to an inactive storage location', function () {
    $inactive = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id, 'is_active' => false]);

    $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_location_id' => $inactive->id,
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['storage_location_id' => 'The storage location must be active.']);

    expect($this->medicationA->fresh()->storage_location_id)->not->toBe($inactive->id);
});

it('updating a medication keeps its current location even after it was deactivated', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->medicationA->update(['storage_location_id' => $location->id]);
    $location->update(['is_active' => false]);

    $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_location_id' => $location->id,
        'name' => 'Renamed',
    ])->assertOk()->assertJsonPath('data.name', 'Renamed');
});

it('updating a medication with an invalid storage_location_id answers 422, not 500', function () {
    $this->medicationA->update(['storage_location_id' => null]);

    $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_location_id' => [1, 2],
    ])->assertStatus(422)->assertJsonValidationErrors(['storage_location_id']);
});

it('updating a medication cannot move it to a deleted storage location', function () {
    $deleted = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    $deleted->delete();

    $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_location_id' => $deleted->id,
    ])->assertStatus(422)->assertJsonValidationErrors(['storage_location_id']);
});

it('admin of facility A CAN use own facility storage_location when creating medication', function () {
    $storageLocationA = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Medicamento Teste',
        'stock_quantity' => 5,
        'lot_number' => 'LT-1',
        'expiration_date' => '2028-01-31',
        'storage_location_id' => $storageLocationA->id,
    ]);

    $response->assertStatus(201)
        ->assertJsonPath('data.storage_location_id', $storageLocationA->id);
});

it('removes future pending doses today when discontinuing a medication and recreates them on reactivation', function () {
    $this->travelTo(now()->setTime(10, 0));

    $resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    Prescription::factory()->create([
        'resident_id' => $resident->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'start_date' => now()->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ]);

    $this->actingAs($this->nurseA)->putJson('/api/medications/'.$this->medicationA->id, [
        'status' => MedicationStatus::Discontinued->value,
    ])->assertStatus(200);

    expect(MedicationSchedule::count())->toBe(0);

    $this->actingAs($this->nurseA)->putJson('/api/medications/'.$this->medicationA->id, [
        'status' => MedicationStatus::Active->value,
    ])->assertStatus(200);

    expect(MedicationSchedule::count())->toBe(1);
});

it('preserves doses when updating a medication without changing its status', function () {
    $this->travelTo(now()->setTime(10, 0));

    $resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $prescription = Prescription::factory()->create([
        'resident_id' => $resident->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'start_date' => now()->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ]);
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $prescription->id,
        'resident_id' => $resident->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(20, 0),
        'status' => 'pending',
    ]);

    $this->actingAs($this->nurseA)->putJson('/api/medications/'.$this->medicationA->id, [
        'dosage' => '10mg',
    ])->assertStatus(200);

    expect(MedicationSchedule::pluck('id')->all())->toBe([$schedule->id]);
});

it('index keeps a stable order across pages when created_at is equal', function () {
    $createdAt = now()->subDay();
    $ids = Medication::factory()->count(44)->create([
        'facility_id' => $this->facilityA->id,
        'created_at' => $createdAt,
    ])->pluck('id')->push($this->medicationA->id);
    $this->medicationA->forceFill(['created_at' => $createdAt])->save();

    $seen = collect([1, 2, 3])->flatMap(fn (int $page) => collect(
        $this->actingAs($this->adminA)->getJson("/api/medications?page={$page}")
            ->assertOk()->json('data'),
    )->pluck('id'));

    expect($seen)->toHaveCount(45)
        ->and($seen->unique())->toHaveCount(45)
        ->and($seen->sort()->values()->all())->toBe($ids->sort()->values()->all())
        ->and($seen->all())->toBe($seen->sortDesc()->values()->all());
});
