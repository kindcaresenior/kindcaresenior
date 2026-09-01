<?php

use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);
});

it('admin de facility A lista residentes da facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('enfermeiro de facility A lista residentes da facility A', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('cuidador de facility A lista residentes da facility A', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('familiar de facility A NÃO lista residentes (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/residents');

    $response->assertStatus(403);
});

it('admin de facility A NÃO lista residentes da facility B (isolamento no index)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertStatus(200)->assertDontSee($this->residentB->name);
});

it('admin de facility A cria residente na facility A', function () {
    $payload = [
        'name' => 'João Silva',
        'birth_date' => '1980-05-15',
        'cpf' => '987.654.321-00',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['name' => 'João Silva', 'facility_id' => $this->facilityA->id]);
});

it('enfermeiro de facility A cria residente na facility A', function () {
    $payload = [
        'name' => 'Maria Costa',
        'birth_date' => '1985-08-20',
    ];

    $response = $this->actingAs($this->nurseA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('cuidador de facility A NÃO cria residente (403)', function () {
    $payload = [
        'name' => 'Pedro Santos',
        'birth_date' => '1990-01-01',
    ];

    $response = $this->actingAs($this->caregiverA)->postJson('/api/residents', $payload);

    $response->assertStatus(403);
});

it('familiar de facility A NÃO cria residente (403)', function () {
    $payload = [
        'name' => 'João da Silva',
        'birth_date' => '1980-05-15',
    ];

    $response = $this->actingAs($this->familiar)->postJson('/api/residents', $payload);

    $response->assertStatus(403);
});

it('enviar facility_id diferente no payload é IGNORADO', function () {
    $payload = [
        'name' => 'João Teste',
        'birth_date' => '1980-05-15',
        'facility_id' => $this->facilityB->id,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('campos obrigatórios ausentes retornam 422', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/residents', []);

    $response->assertStatus(422);

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', ['name' => 'Teste']);

    $response->assertStatus(422);
});

it('admin de facility A vê residente da facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('enfermeiro de facility A vê residente da facility A', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);
});

it('cuidador de facility A vê residente da facility A', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);
});

it('familiar NÃO vê residente (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('admin de facility A NÃO vê residente da facility B (403)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents/'.$this->residentB->id);

    $response->assertStatus(403);
});

it('admin de facility A atualiza residente da facility A', function () {
    $payload = [
        'name' => 'João Silva Atualizado',
        'status' => 'discharged',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'João Silva Atualizado', 'status' => 'discharged']);
});

it('enfermeiro de facility A atualiza residente da facility A', function () {
    $payload = [
        'name' => 'Maria Costa Atualizada',
    ];

    $response = $this->actingAs($this->nurseA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'Maria Costa Atualizada']);
});

it('admin de facility A NÃO atualiza residente da facility B (403)', function () {
    $payload = ['name' => 'Pedro Hackeado'];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentB->id, $payload);

    $response->assertStatus(403);
});

it('familiar NÃO atualiza residente (403)', function () {
    $payload = ['name' => 'João da Silva'];

    $response = $this->actingAs($this->familiar)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(403);
});

it('envio de facility_id no payload de update é IGNORADO', function () {
    $payload = [
        'name' => 'Nome Atualizado',
        'facility_id' => $this->facilityB->id,
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['facility_id' => $this->residentA->facility_id]);
});

it('admin de facility A soft delete de residente da facility A', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertDontSee($this->residentA->name);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?withTrashed=true');

    $response->assertJsonFragment(['name' => $this->residentA->name]);
});

it('enfermeiro NÃO pode soft delete (403)', function () {
    $response = $this->actingAs($this->nurseA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('cuidador NÃO pode soft delete (403)', function () {
    $response = $this->actingAs($this->caregiverA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('familiar NÃO pode soft delete (403)', function () {
    $response = $this->actingAs($this->familiar)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('admin de facility A NÃO edita residente da facility B (403)', function () {
    $payload = ['name' => 'Hacked'];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentB->id, $payload);

    $response->assertStatus(403);
});

it('admin de facility A NÃO exclui residente da facility B (403)', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentB->id);

    $response->assertStatus(403);
});

it('Resource retorna photo_url null quando residente não tem foto', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200)
        ->assertJsonPath('data.photo_url', null);
});

it('cria residente com photo_url válida persiste corretamente', function () {
    $payload = [
        'name' => 'João Foto',
        'birth_date' => '1980-05-15',
        'photo_url' => 'https://example.com/photos/residente.jpg',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)
        ->assertJsonFragment(['photo_url' => 'https://example.com/photos/residente.jpg']);
    expect(Resident::where('name', 'João Foto')->first()->photo_url)
        ->toBe('https://example.com/photos/residente.jpg');
});

it('atualiza residente com photo_url válida persiste corretamente', function () {
    $payload = [
        'photo_url' => 'https://example.com/photos/atualizada.jpg',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)
        ->assertJsonFragment(['photo_url' => 'https://example.com/photos/atualizada.jpg']);
    expect($this->residentA->refresh()->photo_url)->toBe('https://example.com/photos/atualizada.jpg');
});

it('rejeita photo_url que não é uma URL válida ao criar (422)', function () {
    $payload = [
        'name' => 'João Sem URL',
        'birth_date' => '1980-05-15',
        'photo_url' => 'nao-e-url',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(422);
});

it('rejeita photo_url que não é uma URL válida ao atualizar (422)', function () {
    $payload = [
        'photo_url' => 'nao-e-url',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(422);
});
