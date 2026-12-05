<?php

use App\Enums\DietType;
use App\Enums\MealType;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\User;
use App\Services\SystemSettingsService;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
});

/*
 |--------------------------------------------------------------------------
 | RDC 502/2021 & RDC 216/2004 — minimum schedule of 6 meals per day
 |--------------------------------------------------------------------------
 | The canonical meal types in the MealType enum correspond to the daily
 | minimum required for long-term care facilities. Meals outside this set
 | are rejected on write at the validation boundary.
 */

it('recognizes the 6 required meals in the daily schedule', function () {
    $expected = ['breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner', 'supper'];

    expect(MealType::values())
        ->toBe($expected)
        ->and(count(MealType::cases()))->toBe(6);
});

it('accepts a prescription with the 6 required meals in one day', function () {
    $meals = [
        ['meal_type' => 'breakfast', 'scheduled_time' => '07:30'],
        ['meal_type' => 'morning_snack', 'scheduled_time' => '10:30'],
        ['meal_type' => 'lunch', 'scheduled_time' => '12:30'],
        ['meal_type' => 'afternoon_snack', 'scheduled_time' => '15:30'],
        ['meal_type' => 'dinner', 'scheduled_time' => '19:00'],
        ['meal_type' => 'supper', 'scheduled_time' => '21:30'],
    ];

    $response = $this->actingAs($this->admin)
        ->postJson('/api/nutritional-prescriptions', [
            'resident_id' => $this->resident->id,
            'diet_type' => DietType::General->value,
            'route' => 'oral',
            'thickening_level' => 'none',
            'caloric_target_kcal' => 2000,
            'hydration_target_ml' => 2000,
            'valid_from' => now(app(SystemSettingsService::class)->timezone())->toDateString(),
            'meals' => $meals,
        ]);

    $response->assertCreated();
    $this->assertDatabaseHas('prescribed_meals', [
        'nutritional_prescription_id' => $response->json('data.id'),
        'meal_type' => 'lunch',
    ]);
});

it('rejects a meal outside the 6 required types (422)', function () {
    $response = $this->actingAs($this->admin)
        ->postJson('/api/nutritional-prescriptions', [
            'resident_id' => $this->resident->id,
            'diet_type' => DietType::General->value,
            'route' => 'oral',
            'thickening_level' => 'none',
            'valid_from' => now(app(SystemSettingsService::class)->timezone())->toDateString(),
            'meals' => [
                ['meal_type' => 'brunch', 'scheduled_time' => '11:00'], // invalid
            ],
        ]);

    $response->assertStatus(422);
    $response->assertInvalid('meals.0.meal_type');
});

/*
 |--------------------------------------------------------------------------
 | Traceability / LGPD — no deletion through the API
 |--------------------------------------------------------------------------
 | Prescriptions, ingestion records and hydration records keep SoftDeletes at
 | the model level, but none of them can be deleted through the API:
 | DELETE /api/nutritional-prescriptions/{id} answers 405 (a prescription is
 | closed with is_active=false) and the ingestion and hydration endpoints
 | expose no DELETE at all (TASK-309 covered recording only).
 */

it('NutritionalPrescription uses SoftDeletes', function () {
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(NutritionalPrescription::class)))
        ->toBeTrue();
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(MealIngestionLog::class)))
        ->toBeTrue();
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(HydrationLog::class)))
        ->toBeTrue();
});

it('rejects DELETE of a prescription (405) and keeps its links and the audit log intact', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
    ]);
    $meal = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $prescription->id]);
    $ingestion = MealIngestionLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'prescribed_meal_id' => $meal->id,
        'logged_by_user_id' => $this->admin->id,
    ]);

    $this->actingAs($this->admin)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(405);

    $this->assertNotSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);
    $this->assertDatabaseHas('prescribed_meals', ['id' => $meal->id, 'nutritional_prescription_id' => $prescription->id]);
    $this->assertDatabaseHas('meal_ingestion_logs', ['id' => $ingestion->id, 'prescribed_meal_id' => $meal->id, 'deleted_at' => null]);
    $this->assertDatabaseMissing('audit_logs', [
        'model_type' => NutritionalPrescription::class,
        'model_id' => $prescription->id,
        'action' => 'delete',
    ]);
});

it('soft deleting a prescription at the model level keeps meals and ingestion links', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
    ]);
    $meal = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $prescription->id]);

    $prescription->delete();

    $this->assertSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);
    $this->assertDatabaseHas('prescribed_meals', ['id' => $meal->id, 'nutritional_prescription_id' => $prescription->id]);
});

it('MealIngestionLog and HydrationLog do not expose DELETE endpoints', function () {
    $ingestion = MealIngestionLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->admin->id,
        'ingestion_status' => 'full_100',
    ]);
    $hydration = HydrationLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->admin->id,
        'amount_ml' => 200,
    ]);

    // DELETE on the collection is unavailable and returns 404.
    $this->actingAs($this->admin)->deleteJson("/api/caregiver/meal-ingestions/{$ingestion->id}")->assertStatus(404);
    $this->actingAs($this->admin)->deleteJson("/api/caregiver/hydrations/{$hydration->id}")->assertStatus(404);

    // The records remain intact.
    $this->assertDatabaseHas('meal_ingestion_logs', ['id' => $ingestion->id, 'deleted_at' => null]);
    $this->assertDatabaseHas('hydration_logs', ['id' => $hydration->id, 'deleted_at' => null]);
});
