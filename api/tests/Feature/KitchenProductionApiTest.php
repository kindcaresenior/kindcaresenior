<?php

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\MealType;
use App\Enums\ResidentStatus;
use App\Enums\ThickeningLevel;
use App\Models\Allergy;
use App\Models\Facility;
use App\Models\HealthRecord;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

function kitchenPrescription(Resident $resident, array $overrides = [], array $meals = []): NutritionalPrescription
{
    $prescription = NutritionalPrescription::factory()->create(array_merge([
        'facility_id' => $resident->facility_id,
        'resident_id' => $resident->id,
        'is_active' => true,
    ], $overrides));

    foreach ($meals as $mealData) {
        $meal = PrescribedMeal::factory()->create([
            'nutritional_prescription_id' => $prescription->id,
            'meal_type' => $mealData['meal_type'] ?? MealType::LUNCH->value,
            'scheduled_time' => $mealData['scheduled_time'] ?? '12:00',
            'caregiver_instructions' => $mealData['caregiver_instructions'] ?? null,
        ]);

        foreach ($mealData['items'] ?? [] as $itemData) {
            PrescribedMealItem::factory()->create([
                'prescribed_meal_id' => $meal->id,
                'item_description' => $itemData['item_description'],
                'preparation_notes' => $itemData['preparation_notes'] ?? null,
                'is_substitution' => $itemData['is_substitution'] ?? false,
            ]);
        }
    }

    return $prescription;
}

function kitchenEndpoints(): array
{
    return [
        '/api/kitchen/production-summary',
        '/api/kitchen/exceptions',
        '/api/kitchen/labels',
    ];
}

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->kitchenA = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->kitchenB = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Ana Souza',
        'room' => '101',
    ]);
    $this->residentA2 = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Carlos Lima',
        'room' => '102',
    ]);
    $this->residentA3 = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Bruna Costa',
        'room' => '103',
    ]);
    $this->residentB = Resident::factory()->create([
        'facility_id' => $this->facilityB->id,
        'name' => 'Joao Pereira',
        'room' => '201',
    ]);
});

it('counts meals grouped by diet_type considering only active prescriptions', function () {
    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::General->value,
        'route' => AdministrationRoute::Oral->value,
        'thickening_level' => ThickeningLevel::None->value,
    ], [
        ['meal_type' => MealType::BREAKFAST->value],
        ['meal_type' => MealType::LUNCH->value],
    ]);

    kitchenPrescription($this->residentA2, [
        'diet_type' => DietType::Pureed->value,
        'route' => AdministrationRoute::EnteralTube->value,
        'thickening_level' => ThickeningLevel::Level2->value,
    ], [
        ['meal_type' => MealType::LUNCH->value],
        ['meal_type' => MealType::DINNER->value],
        ['meal_type' => MealType::SUPPER->value],
    ]);

    $response = $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary');

    $response->assertStatus(200)
        ->assertJsonPath('data.total_meals', 5)
        ->assertJsonPath('data.by_diet_type.general', 2)
        ->assertJsonPath('data.by_diet_type.pureed', 3)
        ->assertJsonPath('data.by_thickening_level.none', 2)
        ->assertJsonPath('data.by_thickening_level.level_2', 3)
        ->assertJsonPath('data.by_route.oral', 2)
        ->assertJsonPath('data.by_route.enteral_tube', 3)
        ->assertJsonCount(2, 'data.groups');
});

it('includes only active residents in kitchen production, exceptions and labels', function () {
    $meals = [[
        'meal_type' => MealType::LUNCH->value,
        'caregiver_instructions' => 'Postura 90 graus',
    ]];

    foreach (ResidentStatus::cases() as $status) {
        $resident = Resident::factory()->create([
            'facility_id' => $this->facilityA->id,
            'status' => $status->value,
        ]);
        kitchenPrescription($resident, [], $meals);

        if ($status === ResidentStatus::Active) {
            $activeResident = $resident;
        }
    }

    $deletedResident = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'status' => ResidentStatus::Active->value,
    ]);
    kitchenPrescription($deletedResident, [], $meals);
    $deletedResident->delete();

    $summary = $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary?meal_type=lunch')
        ->assertOk()
        ->assertJsonPath('data.total_meals', 1);

    $this->getJson('/api/kitchen/exceptions?meal_type=lunch')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.resident_id', $activeResident->id);

    $this->getJson('/api/kitchen/labels?meal_type=lunch')
        ->assertOk()
        ->assertJsonCount($summary->json('data.total_meals'), 'data')
        ->assertJsonPath('data.0.resident_name', $activeResident->name);
});

it('ignores inactive prescriptions in the production count', function () {
    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::Soft->value,
        'is_active' => false,
    ], [
        ['meal_type' => MealType::BREAKFAST->value],
        ['meal_type' => MealType::LUNCH->value],
        ['meal_type' => MealType::DINNER->value],
    ]);

    kitchenPrescription($this->residentA2, [
        'diet_type' => DietType::General->value,
        'is_active' => true,
    ], [
        ['meal_type' => MealType::LUNCH->value],
    ]);

    $response = $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary');

    $response->assertStatus(200)
        ->assertJsonPath('data.total_meals', 1)
        ->assertJsonPath('data.by_diet_type.general', 1)
        ->assertJsonMissingPath('data.by_diet_type.soft');
});

it('isolates data by facility on the three endpoints', function () {
    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::General->value,
    ], [
        ['meal_type' => MealType::LUNCH->value],
        ['meal_type' => MealType::DINNER->value],
    ]);

    kitchenPrescription($this->residentB, [
        'diet_type' => DietType::Pureed->value,
    ], [
        ['meal_type' => MealType::LUNCH->value],
        ['meal_type' => MealType::DINNER->value],
        ['meal_type' => MealType::SUPPER->value],
        ['meal_type' => MealType::BREAKFAST->value, 'items' => [
            ['item_description' => 'Purê de legumes', 'is_substitution' => true],
        ]],
    ]);

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary')
        ->assertStatus(200)
        ->assertJsonPath('data.total_meals', 2)
        ->assertJsonPath('data.by_diet_type.general', 2)
        ->assertJsonMissingPath('data.by_diet_type.pureed');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/exceptions')
        ->assertStatus(200)
        ->assertJsonCount(0, 'data');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/labels')
        ->assertStatus(200)
        ->assertJsonCount(2, 'data')
        ->assertJsonMissing(['resident_name' => 'Joao Pereira']);
});

it('returns 403 for profiles without access to the kitchen endpoints', function () {
    foreach (kitchenEndpoints() as $uri) {
        $this->actingAs($this->caregiverA)->getJson($uri)
            ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
        $this->actingAs($this->familiarA)->getJson($uri)
            ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    }
});

it('allows access for admin, nutritionist, nurse and kitchen', function () {
    foreach ([$this->adminA, $this->nutritionistA, $this->nurseA, $this->kitchenA] as $user) {
        foreach (kitchenEndpoints() as $uri) {
            $this->actingAs($user)->getJson($uri)->assertStatus(200);
        }
    }
});

it('requires authentication', function () {
    foreach (kitchenEndpoints() as $uri) {
        $this->getJson($uri)->assertStatus(401);
    }
});

it('does not leak clinical data in kitchen responses', function () {
    HealthRecord::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'condition' => 'Diabetes Mellitus tipo 2',
        'description' => 'Historico de hiperglicemia grave',
    ]);

    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::Soft->value,
        'caloric_target_kcal' => 1800,
        'hydration_target_ml' => 2200,
        'notes' => 'Acompanhar ingestao hidrica diariamente',
    ], [
        ['meal_type' => MealType::LUNCH->value, 'items' => [
            ['item_description' => 'Frango desfiado', 'preparation_notes' => 'Sem sal'],
        ]],
    ]);

    foreach (kitchenEndpoints() as $uri) {
        $response = $this->actingAs($this->kitchenA)->getJson($uri)->assertStatus(200);

        $response->assertDontSee('"condition"', false)
            ->assertDontSee('"diagnosis"', false)
            ->assertDontSee('"weight"', false)
            ->assertDontSee('"imc"', false)
            ->assertDontSee('"bmi"', false)
            ->assertDontSee('"health_records"', false)
            ->assertDontSee('"caloric_target_kcal"', false)
            ->assertDontSee('"hydration_target_ml"', false)
            ->assertDontSee('"birth_date"', false)
            ->assertDontSee('"cpf"', false)
            ->assertDontSee('Diabetes Mellitus', false)
            ->assertDontSee('hiperglicemia', false)
            ->assertDontSee('Acompanhar ingestao hidrica diariamente', false);
    }
});

it('filters meal type on three endpoints', function () {
    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::General->value,
        'route' => AdministrationRoute::Oral->value,
        'thickening_level' => ThickeningLevel::None->value,
    ], [
        ['meal_type' => MealType::BREAKFAST->value],
        ['meal_type' => MealType::LUNCH->value, 'caregiver_instructions' => 'Postura 90 graus', 'items' => [
            ['item_description' => 'Sopa de legumes', 'is_substitution' => true],
        ]],
    ]);

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary?meal_type=lunch')
        ->assertStatus(200)
        ->assertJsonPath('data.meal_type', 'lunch')
        ->assertJsonPath('data.total_meals', 1)
        ->assertJsonPath('data.by_diet_type.general', 1);

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary?meal_type=breakfast')
        ->assertStatus(200)
        ->assertJsonPath('data.total_meals', 1);

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/exceptions?meal_type=lunch')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data')
        ->assertJsonCount(2, 'data.0.exceptions');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/exceptions?meal_type=breakfast')
        ->assertStatus(200)
        ->assertJsonCount(0, 'data');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/labels?meal_type=lunch')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.meal_type', 'lunch');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/labels?meal_type=breakfast')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.meal_type', 'breakfast');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/production-summary?meal_type=invalid')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['meal_type']);
});

it('lists exceptions only from active prescriptions with substitutions or preparation notes', function () {
    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::Soft->value,
    ], [
        ['meal_type' => MealType::LUNCH->value, 'items' => [
            ['item_description' => 'Purê de mandioquinha', 'is_substitution' => true],
        ]],
    ]);

    kitchenPrescription($this->residentA2, [
        'diet_type' => DietType::General->value,
    ], [
        ['meal_type' => MealType::LUNCH->value, 'items' => [
            ['item_description' => 'Arroz integral', 'is_substitution' => false, 'preparation_notes' => 'Bem cozido'],
        ]],
    ]);

    kitchenPrescription($this->residentA3, [
        'diet_type' => DietType::General->value,
        'is_active' => false,
    ], [
        ['meal_type' => MealType::LUNCH->value, 'items' => [
            ['item_description' => 'Iogurte', 'is_substitution' => true],
        ]],
    ]);

    $response = $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/exceptions');

    $response->assertStatus(200)
        ->assertJsonCount(2, 'data')
        ->assertJsonMissing(['resident_id' => $this->residentA3->id]);

    $data = collect($response->json('data'));

    $first = $data->firstWhere('resident_id', $this->residentA->id);
    expect($first)->not->toBeNull()
        ->and($first['resident_name'])->toBe('Ana Souza')
        ->and($first['room'])->toBe('101')
        ->and($first['exceptions'])->toHaveCount(1)
        ->and($first['exceptions'][0]['item_description'])->toBe('Purê de mandioquinha')
        ->and($first['exceptions'][0]['is_substitution'])->toBeTrue();

    $second = $data->firstWhere('resident_id', $this->residentA2->id);
    expect($second)->not->toBeNull()
        ->and($second['exceptions'])->toHaveCount(1)
        ->and($second['exceptions'][0]['is_substitution'])->toBeFalse()
        ->and($second['exceptions'][0]['preparation_notes'])->toBe('Bem cozido');
});

it('returns label data with substitutions and allergies', function () {
    $allergy = Allergy::factory()->create(['name' => 'Leite']);
    $this->residentA->allergies()->attach($allergy->id, ['severity' => 'moderada']);

    kitchenPrescription($this->residentA, [
        'diet_type' => DietType::Pureed->value,
        'route' => AdministrationRoute::Oral->value,
        'thickening_level' => ThickeningLevel::Level2->value,
    ], [
        ['meal_type' => MealType::LUNCH->value, 'items' => [
            ['item_description' => 'Frango triturado', 'is_substitution' => true],
            ['item_description' => 'Cenoura cozida', 'is_substitution' => false],
        ]],
    ]);

    $response = $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/labels');

    $response->assertStatus(200)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.room', '101')
        ->assertJsonPath('data.0.resident_name', 'Ana Souza')
        ->assertJsonPath('data.0.meal_type', 'lunch')
        ->assertJsonPath('data.0.diet_type', 'pureed')
        ->assertJsonPath('data.0.thickening_level', 'level_2')
        ->assertJsonPath('data.0.route', 'oral')
        ->assertJsonPath('data.0.substitutions.0', 'Frango triturado')
        ->assertJsonCount(1, 'data.0.substitutions')
        ->assertJsonPath('data.0.allergies.0', 'Leite')
        ->assertJsonCount(1, 'data.0.allergies');
});

it('excludes non-active residents from exceptions and labels', function () {
    $discharged = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Paulo Saio',
        'status' => 'discharged',
        'room' => '105',
    ]);

    kitchenPrescription($discharged, [], [
        ['meal_type' => MealType::LUNCH->value, 'items' => [
            ['item_description' => 'Iogurte', 'is_substitution' => true],
        ]],
    ]);

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/exceptions')
        ->assertStatus(200)
        ->assertJsonCount(0, 'data');

    $this->actingAs($this->kitchenA)
        ->getJson('/api/kitchen/labels')
        ->assertStatus(200)
        ->assertJsonCount(0, 'data');
});
