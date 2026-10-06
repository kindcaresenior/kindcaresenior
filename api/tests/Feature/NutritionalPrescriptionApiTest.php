<?php

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\ThickeningLevel;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->kitchenA = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->validPayload = function (int $residentId, array $overrides = []): array {
        return array_merge([
            'resident_id' => $residentId,
            'diet_type' => DietType::General->value,
            'route' => AdministrationRoute::Oral->value,
            'thickening_level' => ThickeningLevel::None->value,
            'caloric_target_kcal' => 2000,
            'hydration_target_ml' => 2000,
            'valid_from' => now()->toDateString(),
            'is_active' => true,
        ], $overrides);
    };
});

it('admin de facility A lista prescrições nutricionais da facility A', function () {
    NutritionalPrescription::factory()->count(3)->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200)
        ->assertJsonCount(3, 'data');
});

it('index é paginado', function () {
    NutritionalPrescription::factory()->count(15)->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/nutritional-prescriptions?per_page=5');

    $response->assertStatus(200)
        ->assertJsonCount(5, 'data')
        ->assertJsonPath('meta.per_page', 5);
});

it('index filtra por resident_id', function () {
    $otherResident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);

    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $otherResident->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions?resident_id={$this->residentA->id}");

    $response->assertStatus(200)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.resident_id', $this->residentA->id);
});

it('index filtra por is_active', function () {
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'is_active' => true,
    ]);
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'is_active' => false,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/nutritional-prescriptions?is_active=true');

    $response->assertStatus(200)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.is_active', true);
});

it('nutricionista de facility A lista prescrições da facility A', function () {
    $response = $this->actingAs($this->nutritionistA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('enfermeiro de facility A lista prescrições da facility A', function () {
    $response = $this->actingAs($this->nurseA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('cuidador de facility A lista prescrições da facility A', function () {
    $response = $this->actingAs($this->caregiverA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('cozinha de facility A lista prescrições da facility A', function () {
    $response = $this->actingAs($this->kitchenA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('familiar NÃO lista prescrições (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(403);
});

it('admin de facility A NÃO lista prescrições da facility B (isolamento)', function () {
    $otherResident = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $otherResident->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions?resident_id={$otherResident->id}");

    $response->assertStatus(200)
        ->assertJsonCount(0, 'data');
});

it('admin de facility A visualiza prescrição da facility A', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(200)
        ->assertJsonFragment([
            'id' => $prescription->id,
            'resident_id' => $this->residentA->id,
            'diet_type' => $prescription->diet_type->value,
            'route' => $prescription->route->value,
            'thickening_level' => $prescription->thickening_level->value,
            'caloric_target_kcal' => $prescription->caloric_target_kcal,
            'hydration_target_ml' => $prescription->hydration_target_ml,
        ]);
});

it('enfermeiro de facility A visualiza prescrição da facility A', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(200);
});

it('familiar NÃO visualiza prescrição (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin de facility A NÃO visualiza prescrição da facility B (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin de facility A cria prescrição nutricional válida', function () {
    Event::fake();

    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'resident_id' => $this->residentA->id,
            'diet_type' => DietType::General->value,
            'route' => AdministrationRoute::Oral->value,
            'thickening_level' => ThickeningLevel::None->value,
            'caloric_target_kcal' => 2000,
            'hydration_target_ml' => 2000,
            'is_active' => true,
        ]);

    $prescription = NutritionalPrescription::find($response->json('data.id'));

    expect($prescription->facility_id)->toBe($this->facilityA->id)
        ->and($prescription->dietitian_id)->toBe($this->adminA->id)
        ->and($prescription->diet_type)->toBe(DietType::General)
        ->and($prescription->route)->toBe(AdministrationRoute::Oral)
        ->and($prescription->thickening_level)->toBe(ThickeningLevel::None);
});

it('nutricionista de facility A cria prescrição nutricional válida', function () {
    $response = $this->actingAs($this->nutritionistA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'dietitian_id' => $this->nutritionistA->id,
        ]);
});

it('nutricionista cria prescrição com defaults de route e thickening_level', function () {
    $response = $this->actingAs($this->nutritionistA)
        ->postJson('/api/nutritional-prescriptions', [
            'resident_id' => $this->residentA->id,
            'diet_type' => DietType::Soft->value,
            'caloric_target_kcal' => 1800,
            'hydration_target_ml' => 1800,
            'valid_from' => now()->toDateString(),
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'route' => AdministrationRoute::Oral->value,
            'thickening_level' => ThickeningLevel::None->value,
        ]);
});

it('enfermeiro NÃO cria prescrição (403)', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('cuidador NÃO cria prescrição (403)', function () {
    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('cozinha NÃO cria prescrição (403)', function () {
    $response = $this->actingAs($this->kitchenA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('familiar NÃO cria prescrição (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('facility_id e dietitian_id são proibidos no payload (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'facility_id' => $this->facilityB->id,
            'dietitian_id' => 999,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['facility_id', 'dietitian_id']);
});

it('rejeita metas calóricas/hídricas negativas (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'caloric_target_kcal' => -100,
            'hydration_target_ml' => -500,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['caloric_target_kcal', 'hydration_target_ml']);
});

it('rejeita diet_type inválido (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'diet_type' => 'invalid',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['diet_type']);
});

it('rejeita route inválido (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'route' => 'invalid',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['route']);
});

it('rejeita thickening_level inválido (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'thickening_level' => 'invalid',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['thickening_level']);
});

it('rejeita valid_until anterior a valid_from (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'valid_from' => now()->addDays(10)->toDateString(),
            'valid_until' => now()->toDateString(),
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['valid_until']);
});

it('rejeita resident_id de outra facility (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentB->id));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);
});

it('campos obrigatórios ausentes retornam 422', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', []);

    $response->assertStatus(422);
});

it('admin de facility A atualiza prescrição da facility A', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'caloric_target_kcal' => 2500,
            'hydration_target_ml' => 2500,
            'is_active' => false,
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment([
            'caloric_target_kcal' => 2500,
            'hydration_target_ml' => 2500,
            'is_active' => false,
        ]);
});

it('nutricionista atualiza prescrição da facility A', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->nutritionistA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'diet_type' => DietType::Soft->value,
            'notes' => 'Atualizado',
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment([
            'diet_type' => DietType::Soft->value,
            'notes' => 'Atualizado',
        ]);
});

it('cuidador NÃO atualiza prescrição (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'caloric_target_kcal' => 3000,
        ]);

    $response->assertStatus(403);
});

it('familiar NÃO atualiza prescrição (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'caloric_target_kcal' => 3000,
        ]);

    $response->assertStatus(403);
});

it('admin de facility A NÃO atualiza prescrição da facility B (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'caloric_target_kcal' => 3000,
        ]);

    $response->assertStatus(403);
});

it('update rejeita resident_id (422)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'resident_id' => $this->residentB->id,
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);
});

it('admin de facility A soft delete de prescrição da facility A', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);
});

it('cuidador NÃO pode soft delete (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('familiar NÃO pode soft delete (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin de facility A NÃO exclui prescrição da facility B (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('dispara RecordAccessed na visualização de prescrição', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) use ($prescription) {
        return $event->modelClass === NutritionalPrescription::class
            && $event->modelId == $prescription->id
            && $event->action === 'view'
            && $event->residentId == $this->residentA->id;
    });
});

it('dispara RecordModified na criação', function () {
    Event::fake();

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id))
        ->assertStatus(201);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelClass === NutritionalPrescription::class;
    });
});

it('dispara RecordModified na atualização', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);
    Event::fake();

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'caloric_target_kcal' => 2500,
        ]);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($prescription) {
        return $event->action === 'update'
            && $event->modelId == $prescription->id;
    });
});

it('dispara RecordModified no soft delete', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);
    Event::fake();

    $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($prescription) {
        return $event->action === 'delete'
            && $event->modelId == $prescription->id;
    });
});

it('cria nova prescrição e desativa a anterior do mesmo residente', function () {
    $previous = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'is_active' => true,
        'valid_until' => null,
    ]);

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id))
        ->assertStatus(201);

    $previous->refresh();

    expect($previous->is_active)->toBeFalse()
        ->and($previous->valid_until)->not->toBeNull()
        ->and($previous->valid_until->format('Y-m-d H:i:s'))->toBe(now()->format('Y-m-d H:i:s'));

    $activeCount = NutritionalPrescription::where('resident_id', $this->residentA->id)
        ->where('is_active', true)
        ->count();
    expect($activeCount)->toBe(1);
});

it('não afeta prescrições de outros residentes ao criar nova', function () {
    $otherPrescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentB->id,
        'is_active' => true,
        'valid_until' => null,
    ]);

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id))
        ->assertStatus(201);

    $otherPrescription->refresh();

    expect($otherPrescription->is_active)->toBeTrue()
        ->and($otherPrescription->valid_until)->toBeNull();
});

it('cria prescrição com refeições e itens aninhados em uma única chamada', function () {
    $payload = ($this->validPayload)($this->residentA->id, [
        'meals' => [
            [
                'meal_type' => 'lunch',
                'scheduled_time' => '12:30',
                'caregiver_instructions' => 'Postura 90 graus',
                'items' => [
                    [
                        'item_description' => 'Purê de mandioquinha',
                        'preparation_notes' => 'Cozinhar até ficar macio',
                        'is_substitution' => false,
                    ],
                    [
                        'item_description' => 'Frango grelhado',
                        'preparation_notes' => null,
                        'is_substitution' => true,
                    ],
                ],
            ],
            [
                'meal_type' => 'dinner',
                'scheduled_time' => '18:00',
                'items' => [
                    [
                        'item_description' => 'Sopa de legumes',
                        'is_substitution' => false,
                    ],
                ],
            ],
        ],
    ]);

    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', $payload);

    $response->assertStatus(201);

    $prescription = NutritionalPrescription::find($response->json('data.id'));

    expect($prescription->prescribedMeals)->toHaveCount(2);

    $lunch = $prescription->prescribedMeals->firstWhere('meal_type', 'lunch');
    expect($lunch->scheduled_time)->toBe('12:30')
        ->and($lunch->items)->toHaveCount(2);

    $dinner = $prescription->prescribedMeals->firstWhere('meal_type', 'dinner');
    expect($dinner->items)->toHaveCount(1);

    $response->assertJsonPath('data.meals.0.meal_type', 'lunch')
        ->assertJsonPath('data.meals.0.items.0.item_description', 'Purê de mandioquinha')
        ->assertJsonPath('data.meals.0.items.1.is_substitution', true);
});

it('remove refeições e itens associados no cascade delete', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $meal = PrescribedMeal::factory()->create([
        'nutritional_prescription_id' => $prescription->id,
    ]);

    $item = PrescribedMealItem::factory()->create([
        'prescribed_meal_id' => $meal->id,
    ]);

    $prescription->forceDelete();

    $mealExists = PrescribedMeal::where('id', $meal->id)->exists();
    $itemExists = PrescribedMealItem::where('id', $item->id)->exists();

    expect($mealExists)->toBeFalse()
        ->and($itemExists)->toBeFalse();
});

it('soft delete da API não remove refeições (prescrição permanece no banco)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $meal = PrescribedMeal::factory()->create([
        'nutritional_prescription_id' => $prescription->id,
    ]);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);

    expect(PrescribedMeal::where('id', $meal->id)->exists())->toBeTrue();
});
