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

it('admin de facility A lista medicamentos da facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('enfermeiro de facility A lista medicamentos da facility A', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/medications');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('cuidador de facility A lista medicamentos da facility A', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/medications');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('familiar de facility A NÃO lista medicamentos (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/medications');

    $response->assertStatus(403);
});

it('index filtra por status', function () {
    Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'status' => MedicationStatus::Discontinued,
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications?status='.MedicationStatus::Discontinued->value);

    $response->assertStatus(200);
    $body = $response->json('data');
    expect(collect($body)->every(fn ($m) => $m['status'] === MedicationStatus::Discontinued->value))->toBeTrue();
});

it('index filtra por search no nome, princípio ativo ou dosagem', function () {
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

it('admin de facility A NÃO lista medicamentos da facility B (isolamento no index)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertStatus(200);
    $ids = collect($response->json('data'))->pluck('id')->toArray();
    expect($ids)->not->toContain($this->medicationB->id);
});

it('admin de facility A cria medicamento na facility A', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'active_ingredient' => 'Losartana potássica',
        'form' => MedicationForm::Oral->value,
        'stock_quantity' => 120,
        'stock_unit' => 'comprimidos',
        'minimum_stock_threshold' => 30,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => 'Losartana 50mg', 'facility_id' => $this->facilityA->id]);
});

it('enfermeiro de facility A cria medicamento na facility A', function () {
    $payload = [
        'name' => 'Dipirona 1g',
        'form' => MedicationForm::Oral->value,
        'stock_quantity' => 50,
    ];

    $response = $this->actingAs($this->nurseA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('cuidador de facility A NÃO cria medicamento (403)', function () {
    $payload = ['name' => 'Paracetamol 750mg', 'form' => MedicationForm::Oral->value];

    $response = $this->actingAs($this->caregiverA)->postJson('/api/medications', $payload);

    $response->assertStatus(403);
});

it('familiar de facility A NÃO cria medicamento (403)', function () {
    $payload = ['name' => 'Paracetamol 750mg', 'form' => MedicationForm::Oral->value];

    $response = $this->actingAs($this->familiar)->postJson('/api/medications', $payload);

    $response->assertStatus(403);
});

it('enviar facility_id diferente no payload é IGNORADO', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'facility_id' => $this->facilityB->id,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('cria medicamento com os novos campos estendidos', function () {
    $payload = [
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

it('cria medicamento com novos campos nulos quando ausentes', function () {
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

it('expiration_date inválido é rejeitado (422)', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'expiration_date' => 'not-a-date',
    ]);

    $response->assertStatus(422);
});

it('instruções acima do limite são rejeitadas (422)', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'instructions' => str_repeat('a', 1001),
    ]);

    $response->assertStatus(422);
});

it('admin de facility A atualiza os novos campos estendidos', function () {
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

it('recursos serializam os novos campos no show', function () {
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

it('campos obrigatórios ausentes retornam 422', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', []);

    $response->assertStatus(422);
});

it('stock_quantity negativo é rejeitado (422)', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'stock_quantity' => -10,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(422);
});

it('minimum_stock_threshold negativo é rejeitado (422)', function () {
    $payload = [
        'name' => 'Losartana 50mg',
        'form' => MedicationForm::Oral->value,
        'minimum_stock_threshold' => -5,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(422);
});

it('form inválido é rejeitado (422)', function () {
    $payload = ['name' => 'Losartana 50mg', 'form' => 'sublingue'];

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', $payload);

    $response->assertStatus(422);
});

it('admin de facility A vê medicamento da facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->medicationA->name]);
});

it('enfermeiro de facility A vê medicamento da facility A', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);
});

it('cuidador de facility A vê medicamento da facility A', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);
});

it('familiar NÃO vê medicamento (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('admin de facility A NÃO vê medicamento da facility B (403)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications/'.$this->medicationB->id);

    $response->assertStatus(403);
});

it('admin de facility A atualiza medicamento da facility A', function () {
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

it('enfermeiro de facility A atualiza medicamento da facility A', function () {
    $payload = ['name' => 'Dipirona Atualizada'];

    $response = $this->actingAs($this->nurseA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'Dipirona Atualizada']);
});

it('cuidador NÃO atualiza medicamento (403)', function () {
    $payload = ['name' => 'Hackeado'];

    $response = $this->actingAs($this->caregiverA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(403);
});

it('familiar NÃO atualiza medicamento (403)', function () {
    $payload = ['name' => 'Hackeado'];

    $response = $this->actingAs($this->familiar)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(403);
});

it('envio de facility_id no payload de update é IGNORADO', function () {
    $payload = ['name' => 'Nome Atualizado', 'facility_id' => $this->facilityB->id];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['facility_id' => $this->medicationA->facility_id]);
});

it('admin de facility A NÃO atualiza medicamento da facility B (403)', function () {
    $payload = ['name' => 'Hacked'];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationB->id, $payload);

    $response->assertStatus(403);
});

it('admin de facility A soft delete de medicamento da facility A', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);

    $response = $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertDontSee($this->medicationA->name);
});

it('NÃO exclui medicamento ativo (422)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Active->value]);

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(422)
        ->assertJsonValidationErrors(['status']);

    expect(Medication::find($this->medicationA->id))->not->toBeNull();
});

it('NÃO exclui medicamento descontinuado com prescrição associada (422)', function () {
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

it('NÃO exclui medicamento descontinuado cuja prescrição já foi excluída (422)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);
    Prescription::factory()->create([
        'resident_id' => Resident::factory()->create(['facility_id' => $this->facilityA->id])->id,
        'medication_id' => $this->medicationA->id,
    ])->delete();

    $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id)
        ->assertStatus(422);
});

it('NÃO exclui medicamento descontinuado com agendamento associado (422)', function () {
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

it('exclusão resolve alertas de estoque ativos do medicamento', function () {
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

it('enfermeiro NÃO pode soft delete (403)', function () {
    $response = $this->actingAs($this->nurseA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('cuidador NÃO pode soft delete (403)', function () {
    $response = $this->actingAs($this->caregiverA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('familiar NÃO pode soft delete (403)', function () {
    $response = $this->actingAs($this->familiar)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(403);
});

it('admin de facility A NÃO exclui medicamento da facility B (403)', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationB->id);

    $response->assertStatus(403);
});

it('criar/atualizar medicamento com novos campos dispara eventos de auditoria', function () {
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

it('admin de facility A NÃO pode usar storage_location da facility B ao criar medicamento', function () {
    $storageLocationB = StorageLocation::factory()->create(['facility_id' => $this->facilityB->id]);

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Medicamento Teste',
        'storage_location_id' => $storageLocationB->id,
    ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['storage_location_id']);
});

it('admin de facility A NÃO pode usar storage_location da facility B ao atualizar medicamento', function () {
    $storageLocationB = StorageLocation::factory()->create(['facility_id' => $this->facilityB->id]);

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'storage_location_id' => $storageLocationB->id,
    ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['storage_location_id']);
});

it('admin de facility A PODE usar storage_location da própria facility ao criar medicamento', function () {
    $storageLocationA = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Medicamento Teste',
        'storage_location_id' => $storageLocationA->id,
    ]);

    $response->assertStatus(201)
        ->assertJsonPath('data.storage_location_id', $storageLocationA->id);
});

it('descontinuar o medicamento remove as doses pendentes futuras de hoje e reativar as recria', function () {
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

it('atualizar o medicamento sem mudar o status não mexe nas doses', function () {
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
