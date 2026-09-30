<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AuditLog;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->logA = AuditLog::create([
        'user_id' => $this->nurseA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => NursingNote::class,
        'model_id' => 1,
        'action' => 'create',
    ]);
});

it('admin de facility A lista a atividade recente da facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200)->assertJsonFragment([
        'action' => 'create',
        'model_type' => NursingNote::class,
    ]);
});

it('formato do item da atividade segue o AuditLogResource', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200)
        ->assertJsonStructure([
            'data' => [[
                'id',
                'action',
                'model_type',
                'user' => ['id', 'name'],
                'resident' => ['id', 'name'],
                'created_at',
            ]],
        ])
        ->assertJsonMissingPath('data.0.ip_address');
});

it('enfermeiro e cuidador de facility A listam a atividade recente', function () {
    $this->actingAs($this->nurseA)->getJson('/api/dashboard/activity')->assertStatus(200);
    $this->actingAs($this->caregiverA)->getJson('/api/dashboard/activity')->assertStatus(200);
});

it('familiar de facility A NÃO lista a atividade recente (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/dashboard/activity');

    $response->assertStatus(403);
});

it('visitante não autenticado NÃO lista a atividade recente (401)', function () {
    $this->getJson('/api/dashboard/activity')->assertStatus(401);
});

it('admin de facility A NÃO vê atividade de facility B (isolamento)', function () {
    AuditLog::create([
        'user_id' => $this->adminB->id,
        'resident_id' => $this->residentB->id,
        'model_type' => NursingNote::class,
        'model_id' => 2,
        'action' => 'update',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200)
        ->assertJsonFragment(['action' => 'create'])
        ->assertJsonMissing(['action' => 'update']);
});

it('retorna no máximo 10 itens de atividade', function () {
    for ($index = 1; $index <= 12; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => null,
            'model_type' => User::class,
            'model_id' => $this->adminA->id,
            'action' => 'view',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200);
    expect(count($response->json('data')))->toBe(10);
});

it('não dispara eventos de auditoria ao ler o feed (evita recursão)', function () {
    Event::fake([RecordAccessed::class, RecordModified::class]);

    $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    Event::assertNotDispatched(RecordAccessed::class);
    Event::assertNotDispatched(RecordModified::class);
});

// History endpoint tests

it('admin de facility A lista todo o histórico da facility A', function () {
    for ($index = 1; $index <= 24; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => $this->residentA->id,
            'model_type' => NursingNote::class,
            'model_id' => $index,
            'action' => 'create',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200);
    expect(count($response->json('data')))->toBe(10);
    expect($response->json('meta.total'))->toBe(25);
    expect($response->json('meta.per_page'))->toBe(10);
    expect($response->json('meta.last_page'))->toBe(3);
});

it('history retorna registros paginados', function () {
    for ($index = 1; $index <= 14; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => $this->residentA->id,
            'model_type' => NursingNote::class,
            'model_id' => $index,
            'action' => 'create',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?page=2');

    $response->assertStatus(200);
    expect($response->json('meta.current_page'))->toBe(2);
    expect(count($response->json('data')))->toBe(5);
});

it('history ordena do mais recente para o mais antigo', function () {
    $log1 = AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => NursingNote::class,
        'model_id' => 1,
        'action' => 'create',
    ]);

    $log2 = AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => User::class,
        'model_id' => $this->adminA->id,
        'action' => 'update',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200);
    $data = $response->json('data');
    expect(strtotime($data[0]['created_at']))->toBeGreaterThanOrEqual(strtotime($data[1]['created_at']));
});

it('user não autenticado não acessa history (401)', function () {
    $this->getJson('/api/dashboard/history')->assertStatus(401);
});

it('familiar de facility A NÃO acessa history (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/dashboard/history');
    $response->assertStatus(403);
});

it('admin de facility A NÃO vê histórico de facility B', function () {
    AuditLog::create([
        'user_id' => $this->adminB->id,
        'resident_id' => $this->residentB->id,
        'model_type' => NursingNote::class,
        'model_id' => 1,
        'action' => 'create',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200);
    $data = $response->json('data');
    foreach ($data as $item) {
        expect($item['resident']['id'])->not->toBe($this->residentB->id);
    }
});

it('nurse e caregiver acessam history', function () {
    $this->actingAs($this->nurseA)->getJson('/api/dashboard/history')->assertStatus(200);
    $this->actingAs($this->caregiverA)->getJson('/api/dashboard/history')->assertStatus(200);
});

it('history inclui role do usuário', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                [
                    'user' => ['id', 'name', 'role'],
                ],
            ],
        ]);
});

it('history rejeita page inválida (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?page=abc')
        ->assertStatus(422)
        ->assertJsonValidationErrors('page');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?page=0')
        ->assertStatus(422)
        ->assertJsonValidationErrors('page');
});

it('history rejeita per_page inválido (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?per_page=-5')
        ->assertStatus(422)
        ->assertJsonValidationErrors('per_page');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?per_page=0')
        ->assertStatus(422)
        ->assertJsonValidationErrors('per_page');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?per_page=999')
        ->assertStatus(422)
        ->assertJsonValidationErrors('per_page');
});

it('history respeita per_page informado', function () {
    for ($index = 1; $index <= 5; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => $this->residentA->id,
            'model_type' => NursingNote::class,
            'model_id' => $index,
            'action' => 'create',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?per_page=3');

    $response->assertStatus(200)
        ->assertJsonFragment(['per_page' => 3])
        ->assertJsonFragment(['total' => 6])
        ->assertJsonFragment(['last_page' => 2]);
});

it('history filtra por action de atualização', function () {
    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => User::class,
        'model_id' => $this->adminA->id,
        'action' => 'update',
    ]);

    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => NursingNote::class,
        'model_id' => 7,
        'action' => 'view',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?action=update');

    $response->assertStatus(200);
    expect($response->json('meta.total'))->toBe(1);
    expect($response->json('data.0.action'))->toBe('update');
});

it('history filtra por múltiplos model_type', function () {
    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => Medication::class,
        'model_id' => 1,
        'action' => 'create',
    ]);

    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => User::class,
        'model_id' => $this->adminA->id,
        'action' => 'view',
    ]);

    $url = sprintf(
        '/api/dashboard/history?model_type[]=%s&model_type[]=%s',
        urlencode(NursingNote::class),
        urlencode(Medication::class),
    );

    $response = $this->actingAs($this->adminA)->getJson($url);

    $response->assertStatus(200);
    expect($response->json('meta.total'))->toBe(2);
});

it('history rejeita action inválida (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?action=rename')
        ->assertStatus(422)
        ->assertJsonValidationErrors('action');
});

it('history rejeita model_type inválido (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?model_type[]=')
        ->assertStatus(422)
        ->assertJsonValidationErrors('model_type.0');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?model_type='.urlencode(NursingNote::class))
        ->assertStatus(422)
        ->assertJsonValidationErrors('model_type');
});
