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
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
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

it('nutricionista de facility A lista residentes da facility A', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('nutricionista de facility A NÃO lista residentes da facility B (isolamento no index)', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents');

    $response->assertStatus(200)->assertDontSee($this->residentB->name);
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

it('nutricionista de facility A vê residente da facility A', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('nutricionista de facility A NÃO vê residente da facility B (403)', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents/'.$this->residentB->id);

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

it('atualiza residente com cpf null sem erro de validação', function () {
    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, [
        'name' => 'Sem CPF Atualizado',
        'cpf' => null,
    ]);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'Sem CPF Atualizado', 'cpf' => null]);
});

it('cria residente com cpf null', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/residents', [
        'name' => 'Maria Sem Cpf',
        'birth_date' => '1990-01-01',
        'cpf' => null,
    ]);

    $response->assertStatus(201)->assertJsonFragment(['name' => 'Maria Sem Cpf', 'cpf' => null]);
});

it('admin de facility A soft delete de residente da facility A', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertDontSee($this->residentA->name);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?withTrashed=true');

    $response->assertJsonFragment(['name' => $this->residentA->name]);
});

it('aceita as formas textuais e numéricas do filtro withTrashed', function () {
    $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id)->assertStatus(200);

    foreach (['true', '1', 1, true] as $value) {
        $this->actingAs($this->adminA)
            ->getJson('/api/residents?withTrashed='.urlencode((string) $value))
            ->assertStatus(200)
            ->assertJsonFragment(['name' => $this->residentA->name]);
    }
});

it('não inclui deletados quando withTrashed é falso', function () {
    $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id)->assertStatus(200);

    foreach (['false', '0'] as $value) {
        $this->actingAs($this->adminA)
            ->getJson('/api/residents?withTrashed='.$value)
            ->assertStatus(200)
            ->assertJsonMissing(['name' => $this->residentA->name]);
    }
});

it('rejeita valor inválido de withTrashed (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/residents?withTrashed=maybe')
        ->assertStatus(422)
        ->assertJsonValidationErrors('withTrashed');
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
        'photo_url' => 'residente.jpg',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201);
    expect(Resident::where('name', 'João Foto')->first()->photo_url)
        ->toBe('residente.jpg');
});

it('atualiza residente com photo_url válida persiste corretamente', function () {
    $payload = [
        'photo_url' => 'atualizada.jpg',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200);
    expect($this->residentA->refresh()->photo_url)->toBe('atualizada.jpg');
});

it('rejeita photo_url que excede max length ao criar (422)', function () {
    $payload = [
        'name' => 'João Sem URL',
        'birth_date' => '1980-05-15',
        'photo_url' => str_repeat('a', 256),
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(422);
});

it('rejeita photo_url que excede max length ao atualizar (422)', function () {
    $payload = [
        'photo_url' => str_repeat('a', 256),
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(422);
});

it('aceita todos os novos valores de status ao criar', function (string $status) {
    $payload = [
        'name' => 'Residente Status',
        'birth_date' => '1980-05-15',
        'status' => $status,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['status' => $status]);
})->with(['active', 'leave', 'hospitalized', 'pre_admission', 'discharged', 'transferred', 'deceased']);

it('aceita novos valores de status ao atualizar', function (string $status) {
    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, [
        'status' => $status,
    ]);

    $response->assertStatus(200)->assertJsonFragment(['status' => $status]);
})->with(['leave', 'hospitalized', 'pre_admission', 'transferred', 'deceased']);

it('rejeita valor de status fora da lista (422)', function () {
    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, [
        'status' => 'voluntario',
    ]);

    $response->assertStatus(422);
});

it('persiste room, emergency_contact_name e emergency_contact_phone ao criar', function () {
    $payload = [
        'name' => 'Residente Completo',
        'birth_date' => '1980-05-15',
        'room' => '203',
        'emergency_contact_name' => 'Maria Faria',
        'emergency_contact_phone' => '(11) 98888-7777',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'room' => '203',
            'emergency_contact_name' => 'Maria Faria',
            'emergency_contact_phone' => '(11) 98888-7777',
        ]);

    $saved = Resident::where('name', 'Residente Completo')->first();
    expect($saved->room)->toBe('203');
    expect($saved->emergency_contact_name)->toBe('Maria Faria');
    expect($saved->emergency_contact_phone)->toBe('(11) 98888-7777');
});

it('persiste room, emergency_contact_name e emergency_contact_phone ao atualizar', function () {
    $payload = [
        'room' => '305',
        'emergency_contact_name' => 'João Emergência',
        'emergency_contact_phone' => '(21) 97777-6666',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)
        ->assertJsonFragment([
            'room' => '305',
            'emergency_contact_name' => 'João Emergência',
            'emergency_contact_phone' => '(21) 97777-6666',
        ]);

    $this->residentA->refresh();
    expect($this->residentA->room)->toBe('305');
    expect($this->residentA->emergency_contact_name)->toBe('João Emergência');
    expect($this->residentA->emergency_contact_phone)->toBe('(21) 97777-6666');
});

it('aceita null para room e contatos de emergência ao criar', function () {
    $payload = [
        'name' => 'Residente Sem Contato',
        'birth_date' => '1980-05-15',
        'room' => null,
        'emergency_contact_name' => null,
        'emergency_contact_phone' => null,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment([
        'room' => null,
        'emergency_contact_name' => null,
        'emergency_contact_phone' => null,
    ]);
});

it('filtra residentes por care_status no index', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Em Observação',
        'care_status' => 'under_observation',
    ]);
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Cuidados Especiais',
        'care_status' => 'special_care',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?care_status=under_observation');

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Em Observação'])
        ->assertDontSee('Cuidados Especiais');
});

it('filtra residentes por aniversário no index (birthday=mm-dd)', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Aniversariante Hoje',
        'birth_date' => '1980-05-20',
    ]);
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Nascido Outro Dia',
        'birth_date' => '1991-01-05',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?birthday=05-20');

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Aniversariante Hoje'])
        ->assertDontSee('Nascido Outro Dia');
});

it('filtro de aniversário respeita o isolamento entre facilities', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityB->id,
        'name' => 'Aniversariante da Facility B',
        'birth_date' => '1975-05-20',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?birthday=05-20');

    $response->assertStatus(200)->assertDontSee('Aniversariante da Facility B');
});

it('birthday em formato inválido retorna 422', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents?birthday=2025-05-20');

    $response->assertStatus(422);
});
