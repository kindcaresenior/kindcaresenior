<?php

use App\Enums\IngestionStatus;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;

beforeEach(function () {
    Carbon::setTestNow('2026-10-19 12:00:00');
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'name' => 'Ana Costa', 'room' => '101']);
    $this->residentA2 = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'name' => 'Bruno Dias', 'room' => '102']);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id, 'name' => 'Ze Foreign', 'room' => '201']);

    $this->prescription = function (Resident $resident, array $overrides = []): NutritionalPrescription {
        return NutritionalPrescription::factory()->create(array_merge([
            'facility_id' => $resident->facility_id,
            'resident_id' => $resident->id,
            'dietitian_id' => $this->adminA->id,
            'is_active' => true,
            'valid_from' => '2026-09-01 00:00:00',
            'valid_until' => null,
        ], $overrides));
    };

    $this->meal = function (array $overrides = []): MealIngestionLog {
        return MealIngestionLog::create(array_merge([
            'facility_id' => $this->facilityA->id,
            'resident_id' => $this->residentA->id,
            'logged_by_user_id' => $this->caregiverA->id,
            'ingestion_status' => IngestionStatus::FULL_100->value,
            'has_incident' => false,
            'recorded_at' => Carbon::parse('2026-10-05 12:00:00'),
        ], $overrides));
    };

    $this->hydration = function (array $overrides = []): HydrationLog {
        return HydrationLog::create(array_merge([
            'facility_id' => $this->facilityA->id,
            'resident_id' => $this->residentA->id,
            'logged_by_user_id' => $this->caregiverA->id,
            'amount_ml' => 500,
            'recorded_at' => Carbon::parse('2026-10-05 10:00:00'),
        ], $overrides));
    };

    $this->report = function (User $user, string $query = '') {
        return $this->actingAs($user)->getJson('/api/reports/nutrition'.$query);
    };
});

it('aggregates acceptance, refusals, incidents and hydration precisely', function () {
    $prescription = $this->prescription;
    $meal = $this->meal;
    $hydration = $this->hydration;

    $rxA = $prescription($this->residentA, ['diet_type' => 'soft', 'hydration_target_ml' => 1500]);
    // A newer active prescription must win for the hydration target.
    $prescription($this->residentA, ['diet_type' => 'liquid', 'hydration_target_ml' => 1800, 'valid_from' => '2026-10-10 00:00:00']);
    $rxB = $prescription($this->residentA2, ['diet_type' => 'general', 'hydration_target_ml' => 2000]);

    $lunch = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $rxA->id, 'meal_type' => 'lunch']);
    $breakfast = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $rxB->id, 'meal_type' => 'breakfast']);

    $meal(['ingestion_status' => IngestionStatus::FULL_100->value, 'prescribed_meal_id' => $lunch->id]);
    $meal(['ingestion_status' => IngestionStatus::REFUSED->value, 'prescribed_meal_id' => $lunch->id, 'has_incident' => true]);
    // No prescribed meal: counts toward the summary but not the groupings.
    $meal(['ingestion_status' => IngestionStatus::HALF_50->value, 'prescribed_meal_id' => null, 'recorded_at' => Carbon::parse('2026-10-07 12:00:00')]);
    $meal(['resident_id' => $this->residentA2->id, 'ingestion_status' => IngestionStatus::FULL_100->value, 'prescribed_meal_id' => $breakfast->id]);

    // residentA: 1200ml over 2 days, target 1800 => (600/1800)*100 = 33.33
    $hydration(['amount_ml' => 500, 'recorded_at' => Carbon::parse('2026-10-05 10:00:00')]);
    $hydration(['amount_ml' => 700, 'recorded_at' => Carbon::parse('2026-10-06 10:00:00')]);
    // residentA2: 2000ml over 1 day, target 2000 => 100
    $hydration(['resident_id' => $this->residentA2->id, 'amount_ml' => 2000]);

    $response = ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-19');

    $response->assertStatus(200)
        ->assertJsonPath('data.summary.meals_logged', 4)
        ->assertJsonPath('data.summary.residents_with_intake', 2)
        ->assertJsonPath('data.summary.average_acceptance_percentage', 62.5)
        ->assertJsonPath('data.summary.refusals', 1)
        ->assertJsonPath('data.summary.incidents', 1)
        ->assertJsonPath('data.summary.hydration_ml_total', 3200)
        ->assertJsonPath('data.summary.residents_below_hydration_target', 1);

    $byMealType = collect($response->json('data.by_meal_type'));
    expect($byMealType->pluck('meal_type')->all())->toBe(['breakfast', 'lunch'])
        ->and($byMealType->firstWhere('meal_type', 'lunch')['count'])->toBe(2)
        ->and($byMealType->firstWhere('meal_type', 'lunch')['average_acceptance_percentage'])->toBe(50);

    $byDietType = collect($response->json('data.by_diet_type'));
    expect($byDietType->pluck('diet_type')->all())->toBe(['general', 'soft'])
        ->and($byDietType->firstWhere('diet_type', 'soft')['count'])->toBe(2);

    $ana = collect($response->json('data.by_resident'))->firstWhere('name', 'Ana Costa');
    expect($ana['meals_logged'])->toBe(3)
        ->and($ana['average_acceptance_percentage'])->toBe(50)
        ->and($ana['refusals'])->toBe(1)
        ->and($ana['incidents'])->toBe(1)
        ->and($ana['hydration_ml_total'])->toBe(1200)
        ->and($ana['hydration_days'])->toBe(2)
        ->and($ana['hydration_target_ml'])->toBe(1800)
        ->and($ana['hydration_percentage'])->toBe(33.33);
});

it('filters by diet_type and meal_type while keeping hydration for the whole period', function () {
    $prescription = $this->prescription;
    $meal = $this->meal;
    $hydration = $this->hydration;

    $rxA = $prescription($this->residentA, ['diet_type' => 'soft', 'hydration_target_ml' => 1500]);
    $rxB = $prescription($this->residentA2, ['diet_type' => 'general', 'hydration_target_ml' => 2000]);
    $lunch = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $rxA->id, 'meal_type' => 'lunch']);
    $breakfast = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $rxB->id, 'meal_type' => 'breakfast']);

    $meal(['prescribed_meal_id' => $lunch->id]);
    $meal(['resident_id' => $this->residentA2->id, 'prescribed_meal_id' => $breakfast->id]);
    $hydration(['amount_ml' => 400]);

    $response = ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-19&meal_type=breakfast');

    $response->assertStatus(200)
        ->assertJsonPath('data.summary.meals_logged', 1)
        ->assertJsonPath('data.summary.residents_with_intake', 1)
        ->assertJsonPath('data.summary.average_acceptance_percentage', 100)
        ->assertJsonCount(1, 'data.by_meal_type')
        ->assertJsonCount(1, 'data.by_diet_type');

    // Hydration is not filtered by meal type.
    $response->assertJsonPath('data.summary.hydration_ml_total', 400);

    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-19&diet_type=soft')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.meals_logged', 1)
        ->assertJsonPath('data.summary.residents_with_intake', 1)
        ->assertJsonCount(1, 'data.by_diet_type')
        ->assertJsonPath('data.by_diet_type.0.diet_type', 'soft');
});

it('excludes soft-deleted resident records and isolates per facility', function () {
    ($this->meal)();
    ($this->hydration)();

    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-19')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.meals_logged', 1)
        ->assertJsonPath('data.summary.hydration_ml_total', 500);

    $this->residentA->delete();

    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-19')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.meals_logged', 0)
        ->assertJsonPath('data.summary.hydration_ml_total', 0);

    ($this->report)($this->adminB, '?from=2026-10-01&to=2026-10-19')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.meals_logged', 0);
});

it('denies access to caregiver and familiar but allows nutritionist and nurse', function () {
    ($this->report)($this->caregiverA)->assertStatus(403);
    ($this->report)($this->familiarA)->assertStatus(403);
    ($this->report)($this->nutritionistA)->assertStatus(200);
    ($this->report)($this->nurseA)->assertStatus(200);

    $noFacility = User::factory()->withRole('admin')->create(['facility_id' => null]);
    ($this->report)($noFacility)->assertStatus(403);
});

it('uses the prescription in effect at period end even if deactivated later', function () {
    $prescription = $this->prescription;
    $hydration = $this->hydration;

    // Both were already replaced (is_active = false), but were in effect in May.
    $prescription($this->residentA, [
        'hydration_target_ml' => 1500,
        'is_active' => false,
        'valid_from' => '2026-01-01 00:00:00',
        'valid_until' => '2026-06-15 10:00:00',
    ]);
    // valid_until is an exclusive instant (TASK-728d): 2026-06-01 00:00 UTC is
    // 21:00 of 31/05 in São Paulo, inside the last local day, so it counts.
    // (2026-05-31 00:00 UTC would be the evening of 30/05 and would not.)
    $prescription($this->residentA2, [
        'hydration_target_ml' => 2000,
        'is_active' => false,
        'valid_from' => '2026-01-01 00:00:00',
        'valid_until' => '2026-06-01 00:00:00',
    ]);
    // The current prescription (June) must not leak into the May report.
    $prescription($this->residentA, [
        'hydration_target_ml' => 2500,
        'is_active' => true,
        'valid_from' => '2026-06-15 10:00:00',
        'valid_until' => null,
    ]);

    $hydration(['amount_ml' => 750, 'recorded_at' => Carbon::parse('2026-05-10 10:00:00')]);
    $hydration(['resident_id' => $this->residentA2->id, 'amount_ml' => 1000, 'recorded_at' => Carbon::parse('2026-05-10 10:00:00')]);

    $response = ($this->report)($this->adminA, '?from=2026-05-01&to=2026-05-31');

    $response->assertStatus(200)
        ->assertJsonPath('data.summary.residents_below_hydration_target', 2);

    $ana = collect($response->json('data.by_resident'))->firstWhere('name', 'Ana Costa');
    $bruno = collect($response->json('data.by_resident'))->firstWhere('name', 'Bruno Dias');

    expect($ana['hydration_target_ml'])->toBe(1500)
        ->and($ana['hydration_percentage'])->toBe(50)
        ->and($bruno['hydration_target_ml'])->toBe(2000)
        ->and($bruno['hydration_percentage'])->toBe(50);
});

it('exports CSV with hydration fields and audit', function () {
    ($this->prescription)($this->residentA, ['diet_type' => 'soft', 'hydration_target_ml' => 1500]);
    ($this->meal)();
    ($this->hydration)();

    $response = $this->actingAs($this->adminA)
        ->get('/api/reports/nutrition/export?from=2026-10-01&to=2026-10-19');

    $response->assertStatus(200)
        ->assertHeader('content-type', 'text/csv; charset=UTF-8')
        ->assertDownload('nutrition-2026-10-19.csv');

    $csv = $response->streamedContent();

    expect(str_starts_with($csv, "\xEF\xBB\xBF"))->toBeTrue()
        ->and(explode("\n", trim(substr($csv, 3)))[0])
        ->toBe('resident_id;resident_name;room;meals_logged;average_acceptance_percentage;refusals;incidents;hydration_ml_total;hydration_days;hydration_target_ml;hydration_percentage')
        ->and($csv)->toContain('Ana Costa');
});
