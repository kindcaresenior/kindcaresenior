<?php

use App\Models\Employee;
use App\Models\Facility;
use App\Models\User;
use App\Models\Wing;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function wingPayload(): array
{
    return [
        'name' => 'Ala A - Cuidados Especiais',
        'description' => 'Cuidados especiais para residentes com maior necessidade assistencial.',
        'floor' => 'Térreo',
    ];
}

it('blocks wings endpoints for guests', function () {
    $this->getJson('/api/wings')->assertStatus(401);
    $this->postJson('/api/wings', wingPayload())->assertStatus(401);
});

it('allows admin to create a wing within own facility', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/wings', wingPayload());

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Ala A - Cuidados Especiais')
        ->and($response->json('data.type'))->toBe('wing')
        ->and($response->json('data.status'))->toBe('active')
        ->and($response->json('data.floor'))->toBe('Térreo')
        ->and($response->json('data.facility_id'))->toBe($admin->facility_id);
});

it('allows a nurse to create a wing', function () {
    $nurse = User::factory()->withRole('nurse')->create();

    $this->actingAs($nurse)->postJson('/api/wings', wingPayload())->assertStatus(201);
});

it('does not allow a caregiver to create a wing', function () {
    $caregiver = User::factory()->withRole('caregiver')->create();

    $this->actingAs($caregiver)->postJson('/api/wings', wingPayload())->assertStatus(403);
});

it('accepts a care station type', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/wings', [
        'name' => 'Posto de Enfermagem Central',
        'type' => 'care_station',
    ]);

    $response->assertStatus(201);
    expect($response->json('data.type'))->toBe('care_station');
});

it('toggles status through update without deleting the record', function () {
    $admin = User::factory()->withRole('admin')->create();
    $wing = Wing::factory()->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->putJson("/api/wings/{$wing->id}", [
        'status' => 'inactive',
        'floor' => 'Piso 2',
    ]);

    $response->assertStatus(200);
    expect($response->json('data.status'))->toBe('inactive')
        ->and($response->json('data.floor'))->toBe('Piso 2');
});

it('deactivates a wing on delete without physical removal', function () {
    $admin = User::factory()->withRole('admin')->create();
    $wing = Wing::factory()->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->deleteJson("/api/wings/{$wing->id}");

    $response->assertStatus(200);
    expect($wing->refresh()->status->value)->toBe('inactive')
        ->and(Wing::count())->toBe(1);
});

it('lets an admin create a wing in another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->postJson('/api/wings', [
        ...wingPayload(),
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertStatus(201);
    expect($response->json('data.facility_id'))->toBe($otherFacility->id);
});

it('creates the wing in the admin facility when facility_id is omitted', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/wings', wingPayload())->assertStatus(201);

    expect($response->json('data.facility_id'))->toBe($admin->facility_id);
});

it('ignores facility_id sent by a nurse', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($nurse)->postJson('/api/wings', [
        ...wingPayload(),
        'facility_id' => $otherFacility->id,
    ])->assertStatus(201);

    expect($response->json('data.facility_id'))->toBe($nurse->facility_id);
});

it('forbids a nurse without a facility from creating a wing, even naming one', function () {
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => null]);
    $facility = Facility::factory()->create();

    $this->actingAs($nurse)->postJson('/api/wings', [...wingPayload(), 'facility_id' => $facility->id])
        ->assertForbidden();
    expect(Wing::count())->toBe(0);
});

it('rejects a facility that does not exist', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/wings', [...wingPayload(), 'facility_id' => 999999])
        ->assertUnprocessable()->assertJsonValidationErrors('facility_id');
});

it('requires a facility from an admin without one and never saves a wing without a facility', function () {
    $admin = User::factory()->withRole('admin')->create(['facility_id' => null]);
    $facility = Facility::factory()->create();

    $this->actingAs($admin)->postJson('/api/wings', wingPayload())
        ->assertUnprocessable()
        ->assertJsonPath('errors.facility_id.0', 'Choose the facility of the wing.');
    expect(Wing::whereNull('facility_id')->exists())->toBeFalse();

    $response = $this->postJson('/api/wings', [...wingPayload(), 'facility_id' => $facility->id])->assertStatus(201);
    expect($response->json('data.facility_id'))->toBe($facility->id)
        ->and(Wing::whereNull('facility_id')->exists())->toBeFalse();
});

it('returns only wings from the same facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    Wing::factory()->create(['facility_id' => $admin->facility_id, 'name' => 'Ala A']);

    $otherFacility = Facility::factory()->create();
    Wing::factory()->create(['facility_id' => $otherFacility->id, 'name' => 'Ala X']);

    $response = $this->actingAs($admin)->getJson('/api/wings');

    $response->assertStatus(200);
    expect($response->json('data'))->toHaveLength(1)
        ->and($response->json('data.0.name'))->toBe('Ala A');
});

it('prevents admin of facility A from viewing or editing a wing of facility B', function () {
    $facilityA = Facility::factory()->create();
    $facilityB = Facility::factory()->create();
    $adminA = User::factory()->withRole('admin')->create(['facility_id' => $facilityA->id]);
    $wingB = Wing::factory()->create(['facility_id' => $facilityB->id]);

    $this->actingAs($adminA)->getJson("/api/wings/{$wingB->id}")->assertStatus(403);
    $this->actingAs($adminA)->putJson("/api/wings/{$wingB->id}", ['name' => 'Hacked'])->assertStatus(403);
    $this->actingAs($adminA)->deleteJson("/api/wings/{$wingB->id}")->assertStatus(403);
    expect($wingB->refresh()->name)->not->toBe('Hacked');
});

it('allows associating an employee to a wing', function () {
    $admin = User::factory()->withRole('admin')->create();
    $wing = Wing::factory()->create(['facility_id' => $admin->facility_id]);

    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'wing_id' => $wing->id]);

    $response = $this->actingAs($admin)->getJson("/api/employees/{$employee->id}");

    $response->assertStatus(200);
    expect($response->json('data.wing.id'))->toBe($wing->id);
});
