<?php

use App\Enums\IngestionStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

function makePrescribedMeal(Resident $resident): PrescribedMeal
{
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $resident->facility_id,
        'resident_id' => $resident->id,
    ]);

    return PrescribedMeal::factory()->create([
        'nutritional_prescription_id' => $prescription->id,
    ]);
}

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->kitchenA = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseB = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->validMealPayload = function (int $residentId, array $overrides = []): array {
        return array_merge([
            'resident_id' => $residentId,
            'ingestion_status' => IngestionStatus::HALF_50->value,
        ], $overrides);
    };

    $this->validHydrationPayload = function (int $residentId, array $overrides = []): array {
        return array_merge([
            'resident_id' => $residentId,
            'amount_ml' => 200,
        ], $overrides);
    };
});

it('registra aceitação de refeição por cuidador com atribuição automática de facility e usuário', function () {
    $meal = makePrescribedMeal($this->residentA);

    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'prescribed_meal_id' => $meal->id,
            'ingestion_status' => IngestionStatus::PARTIAL_75->value,
            'notes' => 'Aceitou bem, devagar',
            'has_incident' => true,
            'incident_type' => 'coughing',
        ]));

    $response->assertStatus(201)
        ->assertJsonPath('data.resident_id', $this->residentA->id)
        ->assertJsonPath('data.prescribed_meal_id', $meal->id)
        ->assertJsonPath('data.logged_by_user_id', $this->caregiverA->id)
        ->assertJsonPath('data.ingestion_status', 'partial_75')
        ->assertJsonPath('data.notes', 'Aceitou bem, devagar')
        ->assertJsonPath('data.has_incident', true)
        ->assertJsonPath('data.incident_type', 'coughing')
        ->assertJsonMissingPath('data.facility_id');

    $this->assertDatabaseHas('meal_ingestion_logs', [
        'resident_id' => $this->residentA->id,
        'facility_id' => $this->facilityA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'ingestion_status' => IngestionStatus::PARTIAL_75->value,
        'incident_type' => 'coughing',
    ]);
});

it('registra hidratação por cuidador com atribuição automática de facility e usuário', function () {
    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id));

    $response->assertStatus(201)
        ->assertJsonPath('data.resident_id', $this->residentA->id)
        ->assertJsonPath('data.logged_by_user_id', $this->caregiverA->id)
        ->assertJsonPath('data.amount_ml', 200)
        ->assertJsonMissingPath('data.facility_id');

    $this->assertDatabaseHas('hydration_logs', [
        'resident_id' => $this->residentA->id,
        'facility_id' => $this->facilityA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 200,
    ]);
});

it('preenche recorded_at com a data atual quando não informado', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id))
        ->assertStatus(201);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id))
        ->assertStatus(201);

    expect(MealIngestionLog::latest()->first()->recorded_at->isToday())->toBeTrue();
    expect(HydrationLog::latest()->first()->recorded_at->isToday())->toBeTrue();
});

it('respeita um recorded_at informado no payload', function () {
    $recordedAt = now()->subHours(2);

    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'recorded_at' => $recordedAt->toDateTimeString(),
        ]));

    $response->assertStatus(201);
    expect(MealIngestionLog::latest()->first()->recorded_at->toDateTimeString())->toBe($recordedAt->toDateTimeString());
});

it('lista os registros recentes de aceitação de um residente', function () {
    MealIngestionLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'recorded_at' => now()->subHours(3),
    ]);
    MealIngestionLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'recorded_at' => now()->subHours(1),
    ]);
    MealIngestionLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'recorded_at' => now()->subMinutes(30),
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/meal-ingestions/resident/'.$this->residentA->id);

    $response->assertStatus(200)->assertJsonCount(3, 'data');

    $ids = array_column($response->json('data'), 'id');
    expect($ids)->toBe([
        MealIngestionLog::where('recorded_at', now()->subMinutes(30))->first()->id,
        MealIngestionLog::where('recorded_at', now()->subHours(1))->first()->id,
        MealIngestionLog::where('recorded_at', now()->subHours(3))->first()->id,
    ]);
});

it('respeita o limite de registros no resumo', function () {
    MealIngestionLog::factory()->count(5)->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
    ]);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/meal-ingestions/resident/'.$this->residentA->id.'?limit=2')
        ->assertStatus(200)
        ->assertJsonCount(2, 'data');
});

it('calcula o total diário de hidratação com precisão', function () {
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 200,
        'recorded_at' => now()->setTime(9, 0),
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 300,
        'recorded_at' => now()->setTime(14, 0),
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 150,
        'recorded_at' => now()->subDay()->setTime(10, 0),
    ]);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total')
        ->assertStatus(200)
        ->assertJsonPath('data.resident_id', $this->residentA->id)
        ->assertJsonPath('data.date', now()->toDateString())
        ->assertJsonPath('data.total_ml', 500);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total?date='.now()->subDay()->toDateString())
        ->assertStatus(200)
        ->assertJsonPath('data.total_ml', 150);
});

it('permita que admin, enfermeiro, cuidador e nutricionista registrem e visualizem', function () {
    foreach ([$this->adminA, $this->nurseA, $this->caregiverA, $this->nutritionistA] as $user) {
        $this->actingAs($user)
            ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id))
            ->assertStatus(201);

        $this->actingAs($user)
            ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id))
            ->assertStatus(201);

        $this->actingAs($user)
            ->getJson('/api/caregiver/meal-ingestions/resident/'.$this->residentA->id)
            ->assertStatus(200);

        $this->actingAs($user)
            ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total')
            ->assertStatus(200);
    }
});

it('bloqueia familiar e cozinha com 403 em todos os endpoints', function () {
    foreach ([$this->familiarA, $this->kitchenA] as $user) {
        $this->actingAs($user)
            ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id))
            ->assertStatus(403);

        $this->actingAs($user)
            ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id))
            ->assertStatus(403);

        $this->actingAs($user)
            ->getJson('/api/caregiver/meal-ingestions/resident/'.$this->residentA->id)
            ->assertStatus(403);

        $this->actingAs($user)
            ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total')
            ->assertStatus(403);
    }
});

it('isola dados por facility nos endpoints de ingestão e hidratação', function () {
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
        'logged_by_user_id' => $this->nurseB->id,
        'amount_ml' => 999,
        'recorded_at' => now(),
    ]);
    MealIngestionLog::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
        'logged_by_user_id' => $this->nurseB->id,
        'recorded_at' => now(),
    ]);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentB->id))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentB->id))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/meal-ingestions/resident/'.$this->residentB->id)
        ->assertStatus(403);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentB->id.'/daily-total')
        ->assertStatus(403);

    $this->assertDatabaseMissing('hydration_logs', ['resident_id' => $this->residentA->id, 'amount_ml' => 999]);
});

it('rejeita ingestion_status inválido e resident_id ausente', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', [
            'resident_id' => $this->residentA->id,
            'ingestion_status' => 'gobbledygook',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['ingestion_status']);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ['ingestion_status' => IngestionStatus::FULL_100->value])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);
});

it('não aceita facility_id ou logged_by_user_id no payload', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'facility_id' => $this->facilityA->id,
            'logged_by_user_id' => $this->adminA->id,
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['facility_id', 'logged_by_user_id']);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id, [
            'facility_id' => $this->facilityA->id,
            'logged_by_user_id' => $this->adminA->id,
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['facility_id', 'logged_by_user_id']);
});

it('rejeita prescribed_meal_id de outra facility ou de outro residente', function () {
    $mealB = makePrescribedMeal($this->residentB);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'prescribed_meal_id' => $mealB->id,
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['prescribed_meal_id']);

    $otherResident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $mealOtherResident = makePrescribedMeal($otherResident);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'prescribed_meal_id' => $mealOtherResident->id,
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['prescribed_meal_id']);
});

it('rejeita amount_ml zero ou negativo', function () {
    foreach ([0, -10] as $amount) {
        $this->actingAs($this->caregiverA)
            ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id, [
                'amount_ml' => $amount,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['amount_ml']);
    }
});

it('rejeita recorded_at no futuro e data inválida no daily-total', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id, [
            'recorded_at' => now()->addHour()->toDateTimeString(),
        ]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['recorded_at']);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total?date=not-a-date')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['date']);
});

it('exige autenticação em todos os endpoints', function () {
    $this->getJson('/api/caregiver/meal-ingestions/resident/1')->assertStatus(401);
    $this->getJson('/api/caregiver/hydrations/resident/1/daily-total')->assertStatus(401);
    $this->postJson('/api/caregiver/meal-ingestions', [])->assertStatus(401);
    $this->postJson('/api/caregiver/hydrations', [])->assertStatus(401);
});

it('dispara eventos de auditoria ao registrar aceitação de refeição', function () {
    Event::fake();

    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id));

    $logId = $response->json('data.id');

    Event::assertDispatched(RecordModified::class, function ($e) use ($logId) {
        return $e->modelClass === MealIngestionLog::class
            && $e->modelId == $logId
            && $e->residentId == $this->residentA->id
            && $e->userId == $this->caregiverA->id
            && $e->action === 'create';
    });

    Event::assertDispatched(RecordAccessed::class, function ($e) use ($logId) {
        return $e->modelClass === MealIngestionLog::class
            && $e->modelId == $logId
            && $e->residentId == $this->residentA->id
            && $e->userId == $this->caregiverA->id
            && $e->action === 'create';
    });
});

it('dispara eventos de auditoria ao registrar hidratação e ao resumir', function () {
    Event::fake();

    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id));

    $hydrationId = $response->json('data.id');

    Event::assertDispatched(RecordModified::class, function ($e) use ($hydrationId) {
        return $e->modelClass === HydrationLog::class
            && $e->modelId == $hydrationId
            && $e->residentId == $this->residentA->id
            && $e->userId == $this->caregiverA->id
            && $e->action === 'create';
    });

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/meal-ingestions/resident/'.$this->residentA->id);

    Event::assertDispatched(RecordAccessed::class, function ($e) {
        return $e->modelClass === MealIngestionLog::class
            && $e->residentId == $this->residentA->id
            && $e->userId == $this->caregiverA->id
            && $e->action === 'view';
    });

    Event::fake();
    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total');

    Event::assertDispatched(RecordAccessed::class, function ($e) {
        return $e->modelClass === HydrationLog::class
            && $e->residentId == $this->residentA->id
            && $e->userId == $this->caregiverA->id
            && $e->action === 'view';
    });
});
