<?php

use App\Enums\Status;
use App\Models\Facility;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function facilityPayload(): array
{
    return [
        'name' => 'Repouso São Lucas',
        'cnpj' => '12.345.678/0001-90',
        'address' => 'Rua das Flores, 123',
        'city' => 'São Paulo',
        'state' => 'SP',
        'phone' => '(11) 99999-9999',
        'email' => 'contato@saolucas.com.br',
    ];
}

it('blocks facilities endpoints for guests', function () {
    $this->getJson('/api/facilities')->assertStatus(401);
    $this->postJson('/api/facilities', facilityPayload())->assertStatus(401);
});

it('stores, returns and updates the facility zip code', function () {
    $admin = User::factory()->withRole('admin')->create();

    $id = $this->actingAs($admin)
        ->postJson('/api/facilities', [...facilityPayload(), 'zip' => '01310-100'])
        ->assertCreated()
        ->assertJsonPath('data.zip', '01310-100')
        ->json('data.id');

    $this->actingAs($admin)->putJson("/api/facilities/{$id}", ['zip' => '04538-133'])
        ->assertOk()
        ->assertJsonPath('data.zip', '04538-133');

    $this->actingAs($admin)->getJson("/api/facilities/{$id}")
        ->assertOk()
        ->assertJsonPath('data.zip', '04538-133');
});

it('rejects a zip code longer than nine characters', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)
        ->postJson('/api/facilities', [...facilityPayload(), 'zip' => '01310-1000'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('zip');
});

it('lists all facilities for admin', function () {
    Facility::factory()->count(3)->create();
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->getJson('/api/facilities');

    $response->assertStatus(200);
    expect($response->json('data'))->toHaveCount(4);
});

it('lists only own facility for non-admin roles', function (string $role) {
    Facility::factory()->count(2)->create();
    $facility = Facility::factory()->create();
    $user = User::factory()->withRole($role)->create(['facility_id' => $facility->id]);

    $response = $this->actingAs($user)->getJson('/api/facilities');

    $response->assertStatus(200);
    expect($response->json('data'))->toHaveCount(1)
        ->and($response->json('data.0.id'))->toBe($facility->id);
})->with(['nurse', 'caregiver', 'familiar']);

it('allows admin to create a facility', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/facilities', facilityPayload());

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Repouso São Lucas')
        ->and($response->json('data.status'))->toBe('active')
        ->and(Facility::where('name', 'Repouso São Lucas')->exists())->toBeTrue();
});

it('forbids non-admin roles from creating a facility', function (string $role) {
    $user = User::factory()->withRole($role)->create();
    expect(Facility::count())->toBe(1);

    $response = $this->actingAs($user)->postJson('/api/facilities', facilityPayload());

    $response->assertStatus(403);
    expect(Facility::count())->toBe(1);
})->with(['nurse', 'caregiver', 'familiar']);

it('validates facility payload', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/facilities', ['name' => ''])->assertStatus(422);
    $this->actingAs($admin)->postJson('/api/facilities', ['name' => 'X', 'state' => 'SPA'])->assertStatus(422);
});

it('allows admin to update a facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();

    $response = $this->actingAs($admin)->putJson("/api/facilities/{$facility->id}", [
        'name' => 'Novo Nome',
        'status' => 'inactive',
    ]);

    $response->assertStatus(200);
    expect($response->json('data.name'))->toBe('Novo Nome')
        ->and($facility->refresh()->status)->toBe(Status::Inactive);
});

it('forbids non-admin roles from updating a facility', function (string $role) {
    $user = User::factory()->withRole($role)->create();
    $facility = Facility::factory()->create();

    $this->actingAs($user)
        ->putJson("/api/facilities/{$facility->id}", ['name' => 'Hacked'])
        ->assertStatus(403);

    expect($facility->refresh()->name)->not->toBe('Hacked');
})->with(['nurse', 'caregiver', 'familiar']);

it('allows non-admin roles to view their own facility but not others', function (string $role) {
    $ownFacility = Facility::factory()->create();
    $otherFacility = Facility::factory()->create();
    $user = User::factory()->withRole($role)->create(['facility_id' => $ownFacility->id]);

    $this->actingAs($user)->getJson("/api/facilities/{$ownFacility->id}")->assertStatus(200);
    $this->actingAs($user)->getJson("/api/facilities/{$otherFacility->id}")->assertStatus(403);
})->with(['nurse', 'caregiver', 'familiar']);

it('soft deletes a facility as admin', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();

    $response = $this->actingAs($admin)->deleteJson("/api/facilities/{$facility->id}");

    $response->assertStatus(200);
    expect(Facility::find($facility->id))->toBeNull()
        ->and(Facility::withTrashed()->find($facility->id))->not->toBeNull()
        ->and(Facility::withTrashed()->find($facility->id)->deleted_at)->not->toBeNull();
});

it('forbids non-admin roles from deleting a facility', function (string $role) {
    $user = User::factory()->withRole($role)->create();
    $facility = Facility::factory()->create();

    $this->actingAs($user)->deleteJson("/api/facilities/{$facility->id}")->assertStatus(403);
    expect(Facility::find($facility->id))->not->toBeNull();
})->with(['nurse', 'caregiver', 'familiar']);
