<?php

use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->cookA = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityA->id]);
    $this->cookB = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityB->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverB = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);
});

/**
 * Prescription with meals and items, scoped to the resident's facility.
 */
function makePrescription(Resident $resident, array $meals = []): NutritionalPrescription
{
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $resident->facility_id,
        'resident_id' => $resident->id,
        'is_active' => true,
    ]);

    foreach ($meals as $mealData) {
        $meal = PrescribedMeal::factory()->create([
            'nutritional_prescription_id' => $prescription->id,
            'meal_type' => $mealData['meal_type'] ?? 'lunch',
            'scheduled_time' => $mealData['scheduled_time'] ?? '12:00',
        ]);

        foreach ($mealData['items'] ?? [] as $item) {
            PrescribedMealItem::factory()->create([
                'prescribed_meal_id' => $meal->id,
                'item_description' => $item['item_description'],
                'is_substitution' => $item['is_substitution'] ?? false,
            ]);
        }
    }

    return $prescription;
}

it('prescription isolation: kitchen A cannot view facility B meals in production-summary', function () {
    makePrescription($this->residentA, [
        ['meal_type' => 'lunch', 'items' => [['item_description' => 'Alimento de A']]],
    ]);
    makePrescription($this->residentB, [
        ['meal_type' => 'lunch', 'items' => [['item_description' => 'Alimento de B']]],
    ]);

    $summaryA = $this->actingAs($this->cookA)
        ->getJson('/api/kitchen/production-summary?meal_type=lunch')
        ->assertStatus(200)
        ->json('data');

    $summaryB = $this->actingAs($this->cookB)
        ->getJson('/api/kitchen/production-summary?meal_type=lunch')
        ->assertStatus(200)
        ->json('data');

    expect($summaryA)
        ->not->toContain('Alimento de B')
        ->and($summaryB)
        ->not->toContain('Alimento de A');
});

it('prescription isolation: kitchen A does not list exceptions of B at kitchen/exceptions', function () {
    MealIngestionLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'prescribed_meal_id' => null,
        'logged_by_user_id' => $this->caregiverA->id,
        'ingestion_status' => 'refused',
    ]);
    MealIngestionLog::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
        'prescribed_meal_id' => null,
        'logged_by_user_id' => $this->caregiverB->id,
        'ingestion_status' => 'refused',
    ]);

    makePrescription($this->residentB, [
        ['meal_type' => 'lunch', 'items' => [['item_description' => 'Substitute for B', 'is_substitution' => true]]],
    ]);
    $exceptionsB = $this->actingAs($this->cookB)
        ->getJson('/api/kitchen/exceptions?meal_type=lunch')
        ->assertStatus(200)
        ->json('data');

    $exceptionsA = $this->actingAs($this->cookA)
        ->getJson('/api/kitchen/exceptions?meal_type=lunch')
        ->assertStatus(200)
        ->json('data');

    // The exception of B is real (it would show up for B), but never for A. The
    // assertion is about B's data only: A may legitimately have its own exceptions.
    $residentIdsA = collect($exceptionsA)->pluck('resident_id');
    expect($exceptionsB)->not->toBeEmpty()
        ->and($residentIdsA)->not->toContain($this->residentB->id)
        ->and(collect($exceptionsA)->pluck('resident_name'))->not->toContain($this->residentB->name);
});

it('prescription isolation: admin A receives 403 when updating a facility B prescription', function () {
    $prescriptionB = makePrescription($this->residentB);

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescriptionB->id}", [
            'caloric_target_kcal' => 3000,
        ])
        ->assertStatus(403);
});

it('prescription isolation: admin A receives 403 when viewing a facility B prescription', function () {
    $prescriptionB = makePrescription($this->residentB);

    $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions/{$prescriptionB->id}")
        ->assertStatus(403);
});

it('prescription isolation: DELETE of a facility B prescription answers 405 and leaves it untouched', function () {
    $prescriptionB = makePrescription($this->residentB);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescriptionB->id}")
        ->assertStatus(405);

    $this->assertNotSoftDeleted('nutritional_prescriptions', ['id' => $prescriptionB->id]);
});

it('prescription isolation: facility A list does not contain facility B IDs', function () {
    makePrescription($this->residentA);
    $prescriptionB = makePrescription($this->residentB);

    $ids = $this->actingAs($this->adminA)
        ->getJson('/api/nutritional-prescriptions')
        ->assertStatus(200)
        ->json('data');

    expect(collect($ids)->pluck('id'))->not->toContain($prescriptionB->id);
});

it('operational record isolation: caregiver A cannot record ingestion for a facility B resident', function () {
    $mealA = PrescribedMeal::factory()->create([
        'nutritional_prescription_id' => makePrescription($this->residentA)->id,
        'meal_type' => 'lunch',
    ]);

    // Request validation requires resident_id and prescribed_meal_id to belong
    // to the caregiver's facility and rejects the request before the policy;
    // the facility B resident's data is never saved.
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', [
            'resident_id' => $this->residentB->id,
            'prescribed_meal_id' => $mealA->id,
            'ingestion_status' => 'full_100',
        ])
        ->assertStatus(422)
        ->assertInvalid('resident_id');

    expect(MealIngestionLog::where('resident_id', $this->residentB->id)->exists())->toBeFalse();
});

it('operational record isolation: caregiver A cannot record hydration for a facility B resident', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', [
            'resident_id' => $this->residentB->id,
            'amount_ml' => 200,
        ])
        ->assertStatus(422)
        ->assertInvalid('resident_id');

    expect(HydrationLog::where('resident_id', $this->residentB->id)->exists())->toBeFalse();
});

it('operational record isolation: facility A daily total excludes facility B milliliters', function () {
    SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    $this->travelTo(CarbonImmutable::parse('2026-11-27 01:30:00', 'UTC'));

    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 500,
        'recorded_at' => '2026-11-26 13:00:00',
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
        'logged_by_user_id' => $this->caregiverB->id,
        'amount_ml' => 999,
        'recorded_at' => '2026-11-27 01:00:00',
    ]);

    $totalA = $this->actingAs($this->caregiverA)
        ->getJson("/api/caregiver/hydrations/resident/{$this->residentA->id}/daily-total")
        ->assertStatus(200)
        ->assertJsonPath('data.date', '2026-11-26')
        ->json('data.total_ml');

    expect($totalA)->toBe(500);
});

it('operational record isolation: caregiver A cannot view ingestion-summary for a facility B resident', function () {
    $this->actingAs($this->caregiverA)
        ->getJson("/api/caregiver/meal-ingestions/resident/{$this->residentB->id}")
        ->assertStatus(403);
});
