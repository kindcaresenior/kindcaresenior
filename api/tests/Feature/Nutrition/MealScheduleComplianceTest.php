<?php

use App\Enums\DietType;
use App\Enums\MealType;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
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
 | Traceability / LGPD — physical deletion prohibited (SoftDeletes + author)
 |--------------------------------------------------------------------------
 | Prescriptions, ingestion records and hydration records are never physically
 | deleted: they use SoftDeletes and the author of the deletion is recorded
 | in the audit log (RecordModified → audit_logs).
 |
 | NOTE: MealIngestionLog and HydrationLog do not expose DELETE endpoints
 | (TASK-309 covered recording only), so they cannot be deleted through the API.
 | SoftDeletes and the absence of DELETE are verified below.
 */

it('NutritionalPrescription uses SoftDeletes', function () {
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(NutritionalPrescription::class)))
        ->toBeTrue();
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(MealIngestionLog::class)))
        ->toBeTrue();
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(HydrationLog::class)))
        ->toBeTrue();
});

it('soft deletes a prescription and records the author', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
    ]);

    $this->actingAs($this->admin)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    // The record remains in the database after soft deletion.
    $this->assertDatabaseHas('nutritional_prescriptions', ['id' => $prescription->id]);
    $this->assertSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);

    // The audit log records the author of the deletion (action: delete).
    $this->assertDatabaseHas('audit_logs', [
        'user_id' => $this->admin->id,
        'resident_id' => $this->resident->id,
        'model_type' => NutritionalPrescription::class,
        'model_id' => $prescription->id,
        'action' => 'delete',
    ]);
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
