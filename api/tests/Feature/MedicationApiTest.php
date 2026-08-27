<?php

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Tests\TestCase;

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
        'status' => MedicationStatus::Descontinuado,
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications?status='.MedicationStatus::Descontinuado->value);

    $response->assertStatus(200);
    $body = $response->json('data');
    expect(collect($body)->every(fn ($m) => $m['status'] === MedicationStatus::Descontinuado->value))->toBeTrue();
});

it('admin de facility A NÃO lista medicamentos da facility B (isolamento no index)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertStatus(200)->assertDontSee($this->medicationB->name);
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
        'status' => MedicationStatus::Descontinuado->value,
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, $payload);

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Losartana 50mg Atualizado', 'status' => MedicationStatus::Descontinuado->value]);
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
    $response = $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);

    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertDontSee($this->medicationA->name);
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
