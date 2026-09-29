<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AuditLog;
use App\Models\Facility;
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
