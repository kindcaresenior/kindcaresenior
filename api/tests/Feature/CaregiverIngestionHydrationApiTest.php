<?php

use App\Enums\IngestionStatus;
use App\Enums\ResidentStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\PermissionSeeder;

function makePrescribedMeal(Resident $resident, array $overrides = []): PrescribedMeal
{
    $prescription = NutritionalPrescription::factory()->create(array_replace([
        'facility_id' => $resident->facility_id,
        'resident_id' => $resident->id,
        'valid_from' => now()->subDay()->startOfDay(),
        'valid_until' => null,
        'is_active' => true,
    ], $overrides));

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

it('registers a meal ingestion by a caregiver with automatic facility and user assignment', function () {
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

it('registers hydration by a caregiver with automatic facility and user assignment', function () {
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

it('links an active prescribed meal using the same default instant for validation and storage', function () {
    SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    $this->travelTo(CarbonImmutable::parse('2026-11-27 01:30:00', 'UTC'));
    $meal = makePrescribedMeal($this->residentA, ['valid_from' => '2026-11-26 00:00:00']);

    $response = $this->actingAs($this->caregiverA)->postJson('/api/caregiver/meal-ingestions', array_replace(
        ($this->validMealPayload)($this->residentA->id),
        ['resident_id' => (string) $this->residentA->id, 'prescribed_meal_id' => $meal->id],
    ))->assertCreated()->assertJsonPath('data.prescribed_meal_id', $meal->id);

    $this->assertDatabaseHas('meal_ingestion_logs', [
        'id' => $response->json('data.id'),
        'prescribed_meal_id' => $meal->id,
        'recorded_at' => '2026-11-27 01:30:00',
    ]);
});

it('accepts a past linked meal of a closed prescription and stores the supplied instant in UTC', function () {
    SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    $this->travelTo(CarbonImmutable::parse('2026-11-30 12:00:00', 'UTC'));
    $meal = makePrescribedMeal($this->residentA, [
        'valid_from' => '2026-11-26 00:00:00',
        'valid_until' => '2026-11-27 01:00:00',
        'is_active' => false,
    ]);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'prescribed_meal_id' => $meal->id,
            'recorded_at' => '2026-11-26T21:59:59-03:00',
        ]))
        ->assertCreated()
        ->assertJsonPath('data.prescribed_meal_id', $meal->id);

    $this->assertDatabaseHas('meal_ingestion_logs', [
        'prescribed_meal_id' => $meal->id,
        'recorded_at' => '2026-11-27 00:59:59',
    ]);
});

it('rejects a linked meal outside prescription validity', function (string $recordedAt, ?string $validUntil, bool $isActive) {
    SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    $this->travelTo(CarbonImmutable::parse('2026-11-30 12:00:00', 'UTC'));
    $meal = makePrescribedMeal($this->residentA, [
        'valid_from' => '2026-11-26 00:00:00',
        'valid_until' => $validUntil,
        'is_active' => $isActive,
    ]);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'prescribed_meal_id' => $meal->id,
            'recorded_at' => $recordedAt,
        ]))
        ->assertUnprocessable()
        ->assertJsonPath('errors.prescribed_meal_id.0', 'The dietary prescription was not valid at the time of the meal.');

    $this->assertDatabaseCount('meal_ingestion_logs', 0);
})->with([
    'previous local day' => ['2026-11-26 01:00:00', null, true],
    'exclusive end' => ['2026-11-27 01:00:00', '2026-11-27 01:00:00', false],
    'after the end' => ['2026-11-27 01:00:01', '2026-11-27 01:00:00', false],
    'inactive without an end' => ['2026-11-26 12:00:00', null, false],
]);

it('rejects a meal whose prescription was deleted and accepts a log without a link', function () {
    $meal = makePrescribedMeal($this->residentA);
    $meal->nutritionalPrescription->delete();

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'prescribed_meal_id' => $meal->id,
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('prescribed_meal_id');

    $this->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
        'prescribed_meal_id' => null,
    ]))
        ->assertCreated()
        ->assertJsonPath('data.prescribed_meal_id', null);
});

it('fills recorded_at with the current date when not provided', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id))
        ->assertStatus(201);

    $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id))
        ->assertStatus(201);

    expect(MealIngestionLog::latest()->first()->recorded_at->isToday())->toBeTrue();
    expect(HydrationLog::latest()->first()->recorded_at->isToday())->toBeTrue();
});

it('respects a recorded_at provided in the payload', function () {
    $recordedAt = now()->subHours(2);

    $response = $this->actingAs($this->caregiverA)
        ->postJson('/api/caregiver/meal-ingestions', ($this->validMealPayload)($this->residentA->id, [
            'recorded_at' => $recordedAt->toDateTimeString(),
        ]));

    $response->assertStatus(201);
    expect(MealIngestionLog::latest()->first()->recorded_at->toDateTimeString())->toBe($recordedAt->toDateTimeString());
});

it('lists the recent ingestion records of a resident', function () {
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

it('respects the record limit on the summary', function () {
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

it('calculates the daily hydration total accurately', function () {
    SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    $this->travelTo(CarbonImmutable::parse('2026-11-27 01:30:00', 'UTC'));
    $this->residentA->update(['status' => ResidentStatus::Active->value]);
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'is_active' => true,
        'hydration_target_ml' => 1000,
    ]);

    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 200,
        'recorded_at' => '2026-11-26 13:00:00',
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 300,
        'recorded_at' => '2026-11-27 01:00:00',
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'amount_ml' => 150,
        'recorded_at' => '2026-11-26 02:00:00',
    ]);

    $dailyTotalUrl = '/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total';
    $total = $this->actingAs($this->caregiverA)
        ->getJson($dailyTotalUrl)
        ->assertStatus(200)
        ->assertJsonPath('data.resident_id', $this->residentA->id)
        ->assertJsonPath('data.date', '2026-11-26')
        ->assertJsonPath('data.total_ml', 500)
        ->json('data.total_ml');

    $this->getJson($dailyTotalUrl.'?date=2026-11-25')
        ->assertStatus(200)
        ->assertJsonPath('data.date', '2026-11-25')
        ->assertJsonPath('data.total_ml', 150);

    $this->actingAs($this->nutritionistA)
        ->getJson('/api/nutrition/dashboard')
        ->assertOk()
        ->assertJsonCount(1, 'data.alerts.hydration_risk')
        ->assertJsonPath('data.alerts.hydration_risk.0.resident_id', $this->residentA->id)
        ->assertJsonPath('data.alerts.hydration_risk.0.total_ml_today', $total);
});

it('includes the requested local midnight and excludes the next local midnight', function (string $zone, string $date, string $startUtc, string $endUtc) {
    SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => $zone]);
    $this->travelTo(CarbonImmutable::parse('2026-11-28 12:00:00', 'UTC'));

    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'recorded_at' => $startUtc,
        'amount_ml' => 200,
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'logged_by_user_id' => $this->caregiverA->id,
        'recorded_at' => $endUtc,
        'amount_ml' => 300,
    ]);

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentA->id.'/daily-total?date='.$date)
        ->assertOk()
        ->assertJsonPath('data.date', $date)
        ->assertJsonPath('data.total_ml', 200);
})->with([
    'São Paulo' => ['America/Sao_Paulo', '2026-11-26', '2026-11-26 03:00:00', '2026-11-27 03:00:00'],
    '23-hour day in New York' => ['America/New_York', '2026-03-08', '2026-03-08 05:00:00', '2026-03-09 04:00:00'],
]);

it('allows admin, nurse, caregiver and nutritionist to register and view', function () {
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

it('blocks family and kitchen with 403 on all endpoints', function () {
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

it('isolates data by facility on the ingestion and hydration endpoints', function () {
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
        ->assertForbidden()
        ->assertJsonPath('message', 'This action is unauthorized.');

    $this->actingAs($this->caregiverA)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->residentB->id.'/daily-total')
        ->assertForbidden()
        ->assertJsonPath('message', 'This action is unauthorized.');

    $this->assertDatabaseMissing('hydration_logs', ['resident_id' => $this->residentA->id, 'amount_ml' => 999]);
});

it('checks permission to create a log before looking up a soft-deleted resident', function (string $path, string $payloadFactory) {
    $this->residentA->delete();
    $payload = ($this->{$payloadFactory})($this->residentA->id);

    $this->actingAs($this->familiarA)->postJson($path, $payload)
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($this->caregiverA)->postJson($path, $payload)
        ->assertNotFound()->assertJsonPath('message', 'Resource not found.');
})->with([
    'ingestion' => ['/api/caregiver/meal-ingestions', 'validMealPayload'],
    'hydration' => ['/api/caregiver/hydrations', 'validHydrationPayload'],
]);

it('rejects an invalid ingestion_status and a missing resident_id', function () {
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

it('does not accept facility_id or logged_by_user_id in the payload', function () {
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

it('rejects a prescribed_meal_id from another facility or another resident', function () {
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

it('rejects a zero or negative amount_ml', function () {
    foreach ([0, -10] as $amount) {
        $this->actingAs($this->caregiverA)
            ->postJson('/api/caregiver/hydrations', ($this->validHydrationPayload)($this->residentA->id, [
                'amount_ml' => $amount,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['amount_ml']);
    }
});

it('rejects a future recorded_at and an invalid date on daily-total', function () {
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

it('requires authentication on all endpoints', function () {
    $this->getJson('/api/caregiver/meal-ingestions/resident/1')->assertStatus(401);
    $this->getJson('/api/caregiver/hydrations/resident/1/daily-total')->assertStatus(401);
    $this->postJson('/api/caregiver/meal-ingestions', [])->assertStatus(401);
    $this->postJson('/api/caregiver/hydrations', [])->assertStatus(401);
});

it('dispatches audit events when recording a meal ingestion', function () {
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

it('dispatches audit events when recording hydration and when summarizing', function () {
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
