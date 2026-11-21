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

it('admin of facility A lists nutritional prescriptions of facility A', function () {
    NutritionalPrescription::factory()->count(3)->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200)
        ->assertJsonCount(3, 'data');
});

it('index is paginated', function () {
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

it('index filters by resident_id', function () {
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

it('index filters by is_active', function () {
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

it('nutritionist of facility A lists facility A prescriptions', function () {
    $response = $this->actingAs($this->nutritionistA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('nurse of facility A lists facility A prescriptions', function () {
    $response = $this->actingAs($this->nurseA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('caregiver of facility A lists facility A prescriptions', function () {
    $response = $this->actingAs($this->caregiverA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('kitchen of facility A lists facility A prescriptions', function () {
    $response = $this->actingAs($this->kitchenA)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(200);
});

it('family member does NOT list prescriptions (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson('/api/nutritional-prescriptions');

    $response->assertStatus(403);
});

it('admin of facility A does NOT list facility B prescriptions (isolation)', function () {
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

it('admin of facility A views facility A prescription', function () {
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

it('nurse of facility A views facility A prescription', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(200);
});

it('family member does NOT view prescription (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin of facility A does NOT view facility B prescription (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin of facility A creates valid nutritional prescription', function () {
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

it('nutritionist of facility A creates valid nutritional prescription', function () {
    $response = $this->actingAs($this->nutritionistA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'dietitian_id' => $this->nutritionistA->id,
        ]);
});

it('nutritionist creates prescription with route and thickening_level defaults', function () {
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

it('nurse CANNOT create prescription (403)', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('caregiver CANNOT create prescription (403)', function () {
    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('kitchen CANNOT create prescription (403)', function () {
    $response = $this->actingAs($this->kitchenA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('family member CANNOT create prescription (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id));

    $response->assertStatus(403);
});

it('facility_id and dietitian_id are prohibited in payload (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'facility_id' => $this->facilityB->id,
            'dietitian_id' => 999,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['facility_id', 'dietitian_id']);
});

it('rejects negative calorie and hydration goals (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'caloric_target_kcal' => -100,
            'hydration_target_ml' => -500,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['caloric_target_kcal', 'hydration_target_ml']);
});

it('rejects invalid diet_type (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'diet_type' => 'invalid',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['diet_type']);
});

it('rejects invalid route (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'route' => 'invalid',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['route']);
});

it('rejects invalid thickening_level (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'thickening_level' => 'invalid',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['thickening_level']);
});

it('rejects valid_until before valid_from (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'valid_from' => now()->addDays(10)->toDateString(),
            'valid_until' => now()->toDateString(),
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['valid_until']);
});

it('rejects resident_id from another facility (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentB->id));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);
});

it('missing required fields return 422', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', []);

    $response->assertStatus(422);
});

it('admin of facility A updates a facility A prescription', function () {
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

it('nutritionist updates a facility A prescription', function () {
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

it('caregiver cannot update a prescription (403)', function () {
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

it('family member cannot update a prescription (403)', function () {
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

it('admin of facility A cannot update a facility B prescription (403)', function () {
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

it('update rejects resident_id (422)', function () {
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

it('admin of facility A soft deletes a facility A prescription', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);
});

it('caregiver CANNOT soft delete (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('family member CANNOT soft delete (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin of facility A cannot delete a facility B prescription (403)', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('dispatches RecordAccessed when viewing a prescription', function () {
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

it('dispatches RecordModified on creation', function () {
    Event::fake();

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id))
        ->assertStatus(201);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelClass === NutritionalPrescription::class;
    });
});

it('dispatches RecordModified on update', function () {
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

it('dispatches RecordModified on soft deletion', function () {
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

it('creates a prescription and deactivates the previous one for the same resident', function () {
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

it('does not affect other residents prescriptions when creating a new one', function () {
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

it('creates a prescription with nested meals and items in one request', function () {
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

it('removes associated meals and items on cascade delete', function () {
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

it('API soft delete does not remove meals (prescription remains in database)', function () {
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
