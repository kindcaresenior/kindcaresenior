<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AuditLog;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->dietitian = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);

    $this->resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
});

/*
 |--------------------------------------------------------------------------
 | NutritionalPrescription — auditoria clínica
 |--------------------------------------------------------------------------
 */

it('RecordAccessed é emitido ao ler uma prescrição clínica (payload correto)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->resident->id,
    ]);

    Event::fake();

    $this->actingAs($this->nurse)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) use ($prescription) {
        return $event->modelClass === NutritionalPrescription::class
            && $event->modelId == $prescription->id
            && $event->residentId == $this->resident->id
            && $event->userId == $this->nurse->id
            && $event->action === 'view';
    });
});

it('RecordModified é emitido ao atualizar uma prescrição dietética (payload correto)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->resident->id,
    ]);

    Event::fake();

    $this->actingAs($this->dietitian)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'caloric_target_kcal' => 2500,
            'notes' => 'Reajustado',
        ])
        ->assertStatus(200);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($prescription) {
        return $event->modelClass === NutritionalPrescription::class
            && $event->modelId == $prescription->id
            && $event->residentId == $this->resident->id
            && $event->userId == $this->dietitian->id
            && $event->action === 'update';
    });
});

it('RecordModified é emitido ao criar uma prescrição (action create)', function () {
    Event::fake();

    $this->actingAs($this->dietitian)
        ->postJson('/api/nutritional-prescriptions', [
            'resident_id' => $this->resident->id,
            'diet_type' => 'general',
            'route' => 'oral',
            'thickening_level' => 'none',
            'caloric_target_kcal' => 2000,
            'hydration_target_ml' => 2000,
            'valid_from' => now()->toDateString(),
            'is_active' => true,
        ])
        ->assertStatus(201);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->modelClass === NutritionalPrescription::class
            && $event->action === 'create'
            && $event->userId == $this->dietitian->id
            && $event->residentId == $this->resident->id;
    });
});

it('criar uma nova prescrição desativa a anterior e registra acesso sem alterar a nova (persistência no DB)', function () {
    // Sem Event::fake → o listener RecordAuditLog persiste no database.
    $previous = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->resident->id,
        'is_active' => true,
        'valid_until' => null,
    ]);

    $this->actingAs($this->dietitian)->postJson('/api/nutritional-prescriptions', [
        'resident_id' => $this->resident->id,
        'diet_type' => 'soft',
        'route' => 'oral',
        'thickening_level' => 'none',
        'caloric_target_kcal' => 1800,
        'hydration_target_ml' => 1800,
        'valid_from' => now()->toDateString(),
        'is_active' => true,
    ])->assertStatus(201);

    $newPrescription = NutritionalPrescription::where('resident_id', $this->resident->id)
        ->where('id', '!=', $previous->id)
        ->first();

    $previous->refresh();

    // O evento RecordModified (action create) foi emitido para a NOVA
    // prescrição — a desativação da anterior é uma regra de negócio da
    // PrescriptionService, não um evento de auditoria próprio.
    $this->assertDatabaseHas('audit_logs', [
        'user_id' => $this->dietitian->id,
        'resident_id' => $this->resident->id,
        'model_type' => NutritionalPrescription::class,
        'model_id' => $newPrescription->id,
        'action' => 'create',
    ]);

    // A prescrição anterior foi desativada (regra de negócio), não excluída.
    expect($previous->is_active)->toBeFalse()
        ->and($previous->valid_until)->not->toBeNull();
});

/*
 |--------------------------------------------------------------------------
 | Caregiver logs (bedside) — auditoria de intercorrência/hidratação
 |--------------------------------------------------------------------------
 */

it('RecordModified + RecordAccessed são emitidos ao registrar ingestão', function () {
    $meal = PrescribedMeal::factory()->create([
        'nutritional_prescription_id' => NutritionalPrescription::factory()->create([
            'facility_id' => $this->facilityA->id,
            'resident_id' => $this->resident->id,
            'is_active' => true,
        ])->id,
    ]);

    Event::fake();

    $this->actingAs($this->caregiver)
        ->postJson('/api/caregiver/meal-ingestions', [
            'resident_id' => $this->resident->id,
            'prescribed_meal_id' => $meal->id,
            'ingestion_status' => 'partial_75',
            'has_incident' => true,
            'incident_type' => 'coughing',
            'notes' => 'Precisa de apoio postural',
        ])
        ->assertStatus(201);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->modelClass === MealIngestionLog::class
            && $event->action === 'create'
            && $event->userId == $this->caregiver->id
            && $event->residentId == $this->resident->id;
    });

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === MealIngestionLog::class
            && $event->action === 'create'
            && $event->userId == $this->caregiver->id;
    });
});

it('RecordModified é emitido ao registrar hidratação', function () {
    Event::fake();

    $this->actingAs($this->caregiver)
        ->postJson('/api/caregiver/hydrations', [
            'resident_id' => $this->resident->id,
            'amount_ml' => 250,
        ])
        ->assertStatus(201);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->modelClass === HydrationLog::class
            && $event->action === 'create'
            && $event->userId == $this->caregiver->id
            && $event->residentId == $this->resident->id
            && $event->modelId !== null;
    });
});

it('consultar daily-total gera RecordAccessed (view) para o residente', function () {
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->caregiver->id,
        'amount_ml' => 500,
    ]);

    Event::fake();

    $this->actingAs($this->caregiver)
        ->getJson("/api/caregiver/hydrations/resident/{$this->resident->id}/daily-total")
        ->assertStatus(200);

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === HydrationLog::class
            && $event->action === 'view'
            && $event->residentId == $this->resident->id
            && $event->userId == $this->caregiver->id;
    });
});

it('audit_logs persiste linha com resident_id para acesso a prescrição clínica', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->resident->id,
    ]);

    $this->actingAs($this->nurse)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    // O listener (ShouldQueue) roda de forma síncrona em ambiente de teste:
    // a linha de auditoria deve existir imediatamente após a requisição.
    $log = AuditLog::where('user_id', $this->nurse->id)->first();

    expect($log)
        ->not->toBeNull()
        ->and($log->model_type)->toBe(NutritionalPrescription::class)
        ->and((int) $log->model_id)->toBe($prescription->id)
        ->and((int) $log->resident_id)->toBe($this->resident->id)
        ->and((int) $log->user_id)->toBe($this->nurse->id)
        ->and($log->action)->toBe('view')
        ->and($log->ip_address)->toBe('127.0.0.1');
});
