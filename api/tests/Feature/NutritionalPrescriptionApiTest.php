<?php

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\ThickeningLevel;
use App\Enums\UserRole;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\SystemSettingsService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Testing\TestResponse;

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
            'valid_from' => now(app(SystemSettingsService::class)->timezone())->toDateString(),
        ], $overrides);
    };

    $this->prescriptionForUpdate = fn (array $overrides = []) => NutritionalPrescription::factory()->create(array_merge([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'dietitian_id' => $this->nutritionistA->id,
        'is_active' => true,
        'valid_from' => now()->subDay(),
        'valid_until' => null,
        'notes' => 'Manter postura sentada.',
    ], $overrides));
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

    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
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
            'valid_from' => now(app(SystemSettingsService::class)->timezone())->toDateString(),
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

it('rejects resident_id from another facility (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentB->id));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);
});

it('checks permission to create a nutritional prescription before looking up a soft-deleted resident', function () {
    $this->residentA->delete();
    $payload = ($this->validPayload)($this->residentA->id);

    $this->actingAs($this->caregiverA)->postJson('/api/nutritional-prescriptions', $payload)
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($this->adminA)->postJson('/api/nutritional-prescriptions', $payload)
        ->assertNotFound()->assertJsonPath('message', 'Resource not found.');
});

it('missing required fields return 422', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', []);

    $response->assertStatus(422);
});

it('admin of facility A updates a facility A prescription', function () {
    $prescription = ($this->prescriptionForUpdate)();

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'is_active' => false,
            'notes' => 'Encerrada após revisão.',
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment([
            'caloric_target_kcal' => $prescription->caloric_target_kcal,
            'hydration_target_ml' => $prescription->hydration_target_ml,
            'is_active' => false,
            'notes' => 'Encerrada após revisão.',
        ]);
});

it('nutritionist updates a facility A prescription', function () {
    $prescription = ($this->prescriptionForUpdate)(['is_active' => false, 'valid_until' => now()]);

    $response = $this->actingAs($this->nutritionistA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'notes' => 'Atualizado',
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment([
            'diet_type' => $prescription->diet_type->value,
            'notes' => 'Atualizado',
        ]);

    expect($prescription->fresh()->is_active)->toBeFalse()
        ->and($prescription->fresh()->valid_until->eq($prescription->valid_until))->toBeTrue();
});

it('closes an active prescription at the current time and returns meals and items', function (string $actor) {
    $this->freezeSecond(function ($now) use ($actor) {
        $prescription = ($this->prescriptionForUpdate)();
        $meal = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $prescription->id]);
        $item = PrescribedMealItem::factory()->create(['prescribed_meal_id' => $meal->id]);

        $this->actingAs($this->{$actor})
            ->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.id', $prescription->id)
            ->assertJsonPath('data.is_active', false)
            ->assertJsonPath('data.valid_until', $now->toISO8601String())
            ->assertJsonPath('data.notes', $prescription->notes)
            ->assertJsonPath('data.resident.id', $this->residentA->id)
            ->assertJsonPath('data.dietitian.id', $this->nutritionistA->id)
            ->assertJsonPath('data.meals.0.items.0.id', $item->id);

        $closed = $prescription->fresh();
        expect($closed->is_active)->toBeFalse()
            ->and($closed->valid_until->eq($now))->toBeTrue()
            ->and($closed->notes)->toBe($prescription->notes);
    });
})->with(['adminA', 'nutritionistA']);

it('closes a future prescription at the first instant of its start date in the system time zone', function () {
    $prescription = ($this->prescriptionForUpdate)(['valid_from' => now()->addDay()->startOfDay()]);

    $this->actingAs($this->nutritionistA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.is_active', false)
        ->assertJsonPath('data.valid_until', localStartOfDay($prescription->valid_from)->toISO8601String());

    expect($prescription->fresh()->valid_until->eq(localStartOfDay($prescription->valid_from)))->toBeTrue();
});

it('rejects a repeated closure without changing notes or dispatching an audit event', function () {
    $prescription = ($this->prescriptionForUpdate)(['is_active' => false, 'valid_until' => now()]);
    Event::fake([RecordModified::class]);

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'is_active' => false,
            'notes' => 'Observação nova',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('is_active');

    $this->assertDatabaseHas('nutritional_prescriptions', $prescription->getRawOriginal());
    Event::assertNotDispatched(RecordModified::class);
});

it('allows notes to be cleared without changing the active status or dates', function () {
    $prescription = ($this->prescriptionForUpdate)();

    $this->actingAs($this->nutritionistA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['notes' => null])
        ->assertOk()
        ->assertJsonPath('data.notes', null)
        ->assertJsonPath('data.is_active', true)
        ->assertJsonPath('data.valid_from', $prescription->valid_from->toISO8601String())
        ->assertJsonPath('data.valid_until', null);
});

it('rejects is_active values other than JSON false', function (mixed $value) {
    $prescription = ($this->prescriptionForUpdate)();

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['is_active' => $value])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('is_active');

    expect($prescription->fresh()->is_active)->toBeTrue();
})->with([[true], [0], ['false'], [null]]);

it('rejects a body with no changes even when a permitted field is supplied in the query', function () {
    $prescription = ($this->prescriptionForUpdate)();

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}?notes=Other")
        ->assertUnprocessable()
        ->assertJsonValidationErrors('prescription');

    expect($prescription->fresh()->notes)->toBe($prescription->notes);
});

it('rejects extra fields even with null values and keeps the prescription intact', function (string $field, mixed $value, bool $useNull) {
    $prescription = ($this->prescriptionForUpdate)();
    Event::fake([RecordModified::class]);

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'is_active' => false,
            $field => $useNull ? null : $value,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    $this->assertDatabaseHas('nutritional_prescriptions', $prescription->getRawOriginal());
    Event::assertNotDispatched(RecordModified::class);
})->with([
    'diet type' => ['diet_type', 'soft'],
    'route' => ['route', 'oral'],
    'thickening' => ['thickening_level', 'none'],
    'calories' => ['caloric_target_kcal', 1800],
    'hydration' => ['hydration_target_ml', 1500],
    'start date' => ['valid_from', '2026-11-01'],
    'end date' => ['valid_until', '2026-11-28'],
    'unknown field' => ['unexpected', 'value'],
])->with(['non-null value' => false, 'null value' => true]);

it('denies closing for a read-only role before validating the body', function (string $actor) {
    $prescription = ($this->prescriptionForUpdate)();

    $this->actingAs($this->{$actor})
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['is_active' => false])
        ->assertForbidden();

    $this->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['caloric_target_kcal' => null])
        ->assertForbidden();
})->with(['nurseA', 'caregiverA', 'kitchenA', 'familiar']);

it('denies closing a prescription from another facility before validating the body', function () {
    $prescription = ($this->prescriptionForUpdate)();

    $this->actingAs($this->adminB)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", ['caloric_target_kcal' => null])
        ->assertForbidden();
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

// The API has no destroy route: the router answers 405 before authentication
// and route-model binding run, so the answer never depends on the caller or
// on the record. Prescriptions are closed with { is_active: false } instead.
function allowedMethods(TestResponse $response): array
{
    $methods = array_map('trim', explode(',', (string) $response->headers->get('Allow')));
    sort($methods);

    return $methods;
}

it('answers 405 to DELETE for every role, with an Allow header that excludes DELETE', function (string $role) {
    $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
    $own = ($this->prescriptionForUpdate)();
    $other = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
    ]);

    foreach ([$own->id, $other->id, 999999] as $id) {
        $response = $this->actingAs($user)->deleteJson("/api/nutritional-prescriptions/{$id}");

        $response->assertStatus(405);
        expect(allowedMethods($response))->toBe(['GET', 'HEAD', 'PATCH', 'PUT']);
    }

    expect(NutritionalPrescription::query()->whereKey([$own->id, $other->id])->count())->toBe(2);
})->with(UserRole::values());

it('answers 405 (not 401) to an anonymous DELETE, whether or not the prescription exists', function () {
    $own = ($this->prescriptionForUpdate)();

    foreach ([$own->id, 999999] as $id) {
        $response = $this->deleteJson("/api/nutritional-prescriptions/{$id}");

        $response->assertStatus(405);
        expect(allowedMethods($response))->toBe(['GET', 'HEAD', 'PATCH', 'PUT']);
    }

    $this->assertNotSoftDeleted('nutritional_prescriptions', ['id' => $own->id]);
});

it('keeps an active prescription untouched, readable and in the history after a DELETE attempt', function () {
    $this->freezeSecond();
    $prescription = ($this->prescriptionForUpdate)();
    $meal = PrescribedMeal::factory()->create(['nutritional_prescription_id' => $prescription->id]);
    $item = PrescribedMealItem::factory()->create(['prescribed_meal_id' => $meal->id]);
    $before = DB::table('nutritional_prescriptions')->where('id', $prescription->id)
        ->first(['deleted_at', 'is_active', 'valid_from', 'valid_until']);
    Event::fake();

    $this->actingAs($this->adminA)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(405);

    $after = DB::table('nutritional_prescriptions')->where('id', $prescription->id)
        ->first(['deleted_at', 'is_active', 'valid_from', 'valid_until']);
    expect($after)->toEqual($before)
        ->and($after->deleted_at)->toBeNull()
        ->and((bool) $after->is_active)->toBeTrue()
        ->and($after->valid_until)->toBeNull();

    Event::assertNotDispatched(RecordModified::class);

    $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $prescription->id)
        ->assertJsonPath('data.meals.0.id', $meal->id)
        ->assertJsonPath('data.meals.0.items.0.id', $item->id);

    $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions?resident_id={$this->residentA->id}")
        ->assertOk()
        ->assertJsonPath('data.0.id', $prescription->id)
        ->assertJsonPath('data.0.meals.0.items.0.id', $item->id);
});

it('omits a legacy prescription deleted directly in the database from the list and answers 404 on detail', function () {
    $legacy = ($this->prescriptionForUpdate)();
    $visible = ($this->prescriptionForUpdate)(['is_active' => false, 'valid_until' => now()]);
    DB::table('nutritional_prescriptions')->where('id', $legacy->id)->update(['deleted_at' => now()]);

    $ids = collect($this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions?resident_id={$this->residentA->id}")
        ->assertOk()
        ->json('data'))->pluck('id');

    expect($ids)->toContain($visible->id)->not->toContain($legacy->id);

    $this->actingAs($this->adminA)
        ->getJson("/api/nutritional-prescriptions/{$legacy->id}")
        ->assertNotFound();
});

it('closes a prescription through PUT and PATCH with is_active=false and keeps it in the history', function (string $verb) {
    $prescription = ($this->prescriptionForUpdate)();

    $this->actingAs($this->nutritionistA)
        ->json($verb, "/api/nutritional-prescriptions/{$prescription->id}", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.is_active', false);

    $this->assertNotSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);
    $this->actingAs($this->nutritionistA)
        ->getJson("/api/nutritional-prescriptions?resident_id={$this->residentA->id}&is_active=0")
        ->assertOk()
        ->assertJsonPath('data.0.id', $prescription->id);
})->with(['PUT', 'PATCH']);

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
    $prescription = ($this->prescriptionForUpdate)();
    Event::fake();

    $this->actingAs($this->adminA)
        ->putJson("/api/nutritional-prescriptions/{$prescription->id}", [
            'is_active' => false,
        ])->assertOk();

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($prescription) {
        return $event->action === 'update'
            && $event->modelClass === NutritionalPrescription::class
            && $event->modelId === (string) $prescription->id
            && $event->residentId === (string) $prescription->resident_id
            && $event->userId === (string) $this->adminA->id;
    });
});

it('creates a prescription and deactivates the previous one for the same resident', function () {
    // `valid_until` is compared with now() to the second.
    $this->freezeSecond();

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

it('keeps a replaced prescription readable in the detail and in the history', function () {
    $previous = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facilityA->id,
        'resident_id' => $this->residentA->id,
        'is_active' => true,
        'valid_until' => null,
    ]);

    $newId = $this->actingAs($this->nutritionistA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id))
        ->assertStatus(201)
        ->json('data.id');

    $this->actingAs($this->nutritionistA)
        ->getJson("/api/nutritional-prescriptions/{$previous->id}")
        ->assertOk()
        ->assertJsonPath('data.is_active', false);

    $ids = collect($this->actingAs($this->nutritionistA)
        ->getJson("/api/nutritional-prescriptions?resident_id={$this->residentA->id}")
        ->assertOk()
        ->json('data'))->pluck('id');

    expect($ids)->toContain($previous->id)->toContain($newId);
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

it('reports the system day in the system time zone', function () {
    $this->travelTo(Carbon\Carbon::parse('2026-11-27 01:30:00', 'UTC'));

    $this->actingAs($this->nurseA)
        ->getJson('/api/system/today')
        ->assertOk()
        ->assertExactJson(['data' => ['date' => '2026-11-26', 'timezone' => 'America/Sao_Paulo']]);
});

it('lets every authenticated role read the system day and rejects anonymous callers', function (string $role) {
    $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($user)->getJson('/api/system/today')->assertOk()->assertJsonStructure(['data' => ['date', 'timezone']]);
})->with(['admin', 'nurse', 'caregiver', 'familiar', 'nutritionist', 'kitchen']);

it('rejects anonymous access to the system day', function () {
    $this->getJson('/api/system/today')->assertUnauthorized();
});

it('accepts today and rejects tomorrow in the system time zone', function () {
    $this->travelTo(Carbon\Carbon::parse('2026-11-27 01:30:00', 'UTC'));

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, ['valid_from' => '2026-11-26']))
        ->assertCreated();

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, ['valid_from' => '2026-11-27']))
        ->assertStatus(422)
        ->assertJsonValidationErrors('valid_from')
        ->assertJsonPath('errors.valid_from.0', 'The valid from date cannot be in the future.');
});

it('does not close the active prescription when the start date is in the future', function () {
    $active = ($this->prescriptionForUpdate)();

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'valid_from' => now(app(SystemSettingsService::class)->timezone())->addDay()->toDateString(),
        ]))
        ->assertStatus(422);

    expect($active->fresh()->is_active)->toBeTrue()
        ->and($active->fresh()->valid_until)->toBeNull()
        ->and(NutritionalPrescription::where('resident_id', $this->residentA->id)->count())->toBe(1);
});

it('accepts a past start date', function () {
    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [
            'valid_from' => now(app(SystemSettingsService::class)->timezone())->subDays(30)->toDateString(),
        ]))
        ->assertCreated();
});

it('rejects a malformed valid_from on create', function (string $value) {
    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, ['valid_from' => $value]))
        ->assertStatus(422)
        ->assertJsonValidationErrors('valid_from');

    expect(NutritionalPrescription::count())->toBe(0);
})->with(['2026-11-26T23:00:00', '2026-11-26 23:00', '2026-02-30', '26/11/2026']);

it('stores valid_from at midnight UTC of the sent date', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, ['valid_from' => '2026-01-15']))
        ->assertCreated();

    expect(NutritionalPrescription::find($response->json('data.id'))->valid_from->utc()->format('Y-m-d H:i:s'))
        ->toBe('2026-01-15 00:00:00');
});

it('rejects is_active and valid_until on create without touching the active prescription', function (string $field, mixed $value) {
    $active = ($this->prescriptionForUpdate)();

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, [$field => $value]))
        ->assertStatus(422)
        ->assertJsonValidationErrors($field);

    expect($active->fresh()->is_active)->toBeTrue()
        ->and($active->fresh()->valid_until)->toBeNull()
        ->and(NutritionalPrescription::where('resident_id', $this->residentA->id)->count())->toBe(1);
})->with([
    'is_active true' => ['is_active', true],
    'is_active false' => ['is_active', false],
    'is_active null' => ['is_active', null],
    'valid_until value' => ['valid_until', '2026-11-28'],
    'valid_until null' => ['valid_until', null],
]);

it('closes a previous prescription that has not started on its own start date', function () {
    $future = ($this->prescriptionForUpdate)(['valid_from' => now()->addDays(3)->startOfDay()]);

    $this->actingAs($this->adminA)
        ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id))
        ->assertCreated();

    $future->refresh();
    expect($future->is_active)->toBeFalse()
        ->and($future->valid_until->eq(localStartOfDay($future->valid_from)))->toBeTrue();
});

it('decides whether the previous prescription started by date in the system time zone', function (string $zone, string $now, string $validFrom, ?string $expectedEnd) {
    SystemSetting::create(['key' => 'default_timezone', 'value' => $zone]);
    $this->travelTo(Carbon\Carbon::parse($now, 'UTC'));
    $today = now($zone)->toDateString();

    foreach (['post', 'put'] as $via) {
        $previous = ($this->prescriptionForUpdate)(['valid_from' => Carbon\Carbon::parse($validFrom, 'UTC')->startOfDay(), 'is_active' => true, 'valid_until' => null]);

        if ($via === 'post') {
            $this->actingAs($this->adminA)
                ->postJson('/api/nutritional-prescriptions', ($this->validPayload)($this->residentA->id, ['valid_from' => $today]))
                ->assertCreated();
        } else {
            $this->actingAs($this->nutritionistA)
                ->putJson("/api/nutritional-prescriptions/{$previous->id}", ['is_active' => false])
                ->assertOk();
        }

        $previous->refresh();
        expect($previous->is_active)->toBeFalse()
            ->and($previous->valid_until->eq($expectedEnd === null ? now() : Carbon\Carbon::parse($expectedEnd, 'UTC')))->toBeTrue("{$via}: {$previous->valid_until->toIso8601String()}");

        NutritionalPrescription::query()->delete();
    }
})->with([
    // `null` = started: ends now. Otherwise the first instant of the start
    // date in the system time zone, in UTC.
    'Sao Paulo, date not reached' => ['America/Sao_Paulo', '2026-11-27 01:30:00', '2026-11-27', '2026-11-27 03:00:00'],
    'Tokyo, date not reached' => ['Asia/Tokyo', '2026-11-26 10:00:00', '2026-11-27', '2026-11-26 15:00:00'],
    'Tokyo, date already reached' => ['Asia/Tokyo', '2026-11-26 16:00:00', '2026-11-27', null],
]);

// First instant of a prescription's start date in the system time zone, in UTC.
function localStartOfDay(Carbon\Carbon $validFrom): Carbon\Carbon
{
    return Carbon\Carbon::parse(
        $validFrom->copy()->utc()->toDateString(),
        app(SystemSettingsService::class)->timezone()
    )->startOfDay()->utc();
}
