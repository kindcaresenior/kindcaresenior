<?php

use App\Models\Facility;
use App\Models\StorageLocation;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Database\Seeders\StorageLocationSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);

    $this->seed(StorageLocationSeeder::class);
});

it('blocks storage-locations endpoints for guests', function () {
    $this->getJson('/api/storage-locations')->assertStatus(401);
    $this->postJson('/api/storage-locations', ['name' => 'Teste', 'code' => 'test'])->assertStatus(401);
});

it('returns only storage locations from the same facility', function () {
    StorageLocation::factory()->create(['facility_id' => $this->facilityA->id, 'name' => 'Extra Location A']);
    StorageLocation::factory()->create(['facility_id' => $this->facilityB->id, 'name' => 'Location B']);

    $response = $this->actingAs($this->adminA)->getJson('/api/storage-locations');

    $response->assertStatus(200);
    $data = $response->json('data');
    // Should include the 6 seeded defaults + the extra factory-created location
    expect(collect($data)->contains('name', 'Extra Location A'))->toBeTrue()
        ->and(collect($data)->contains('name', 'Location B'))->toBeFalse();
});

it('allows admin to create a storage location within own facility', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/storage-locations', [
        'name' => 'Armário C3',
        'code' => 'cabinet_c3',
        'description' => 'Antibióticos de ampola',
        'icon' => 'shelves',
    ]);

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Armário C3')
        ->and($response->json('data.code'))->toBe('cabinet_c3')
        ->and($response->json('data.icon'))->toBe('shelves')
        ->and($response->json('data.is_active'))->toBeTrue()
        ->and($response->json('data.facility_id'))->toBe($this->facilityA->id);
    $this->assertDatabaseHas('storage_locations', [
        'facility_id' => $this->facilityA->id,
        'code' => 'cabinet_c3',
    ]);
});

it('allows a nurse to create a storage location', function () {
    $this->actingAs($this->nurseA)
        ->postJson('/api/storage-locations', ['name' => 'Nova Gaveta', 'code' => 'drawer_new'])
        ->assertStatus(201);
});

it('does not allow a caregiver to create a storage location', function () {
    $this->actingAs($this->caregiverA)
        ->postJson('/api/storage-locations', ['name' => 'Nova Gaveta', 'code' => 'drawer_new'])
        ->assertStatus(403);
});

it('prevents duplicate code within the same facility', function () {
    StorageLocation::factory()->create([
        'facility_id' => $this->facilityA->id,
        'code' => 'cabinet_dup',
    ]);

    $this->actingAs($this->adminA)
        ->postJson('/api/storage-locations', [
            'name' => 'Outro Armário',
            'code' => 'cabinet_dup',
        ])
        ->assertStatus(422);
});

it('prevents reusing a code of a soft-deleted storage location', function () {
    $location = StorageLocation::factory()->create([
        'facility_id' => $this->facilityA->id,
        'code' => 'cabinet_old',
    ]);

    // Soft delete it
    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$location->id}");

    // Attempt to create a new location with the same code — the DB unique
    // constraint includes soft-deleted rows, so validation must reject it
    // with 422 rather than letting the insert fail with a 500.
    $this->actingAs($this->adminA)
        ->postJson('/api/storage-locations', [
            'name' => 'Novo Armário',
            'code' => 'cabinet_old',
        ])
        ->assertStatus(422);
});

it('allows the same code in a different facility', function () {
    StorageLocation::factory()->create([
        'facility_id' => $this->facilityA->id,
        'code' => 'shared_code',
    ]);

    $adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);

    $this->actingAs($adminB)
        ->postJson('/api/storage-locations', [
            'name' => 'Local Compartilhado',
            'code' => 'shared_code',
        ])
        ->assertStatus(201);
});

it('shows a single storage location', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)->getJson("/api/storage-locations/{$location->id}");

    $response->assertStatus(200);
    expect($response->json('data.id'))->toBe($location->id)
        ->and($response->json('data.name'))->toBe($location->name);
});

it('updates a storage location', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)->putJson("/api/storage-locations/{$location->id}", [
        'name' => 'Armário Atualizado',
        'is_active' => false,
    ]);

    $response->assertStatus(200);
    expect($response->json('data.name'))->toBe('Armário Atualizado')
        ->and($response->json('data.is_active'))->toBe(false);
    $this->assertDatabaseHas('storage_locations', [
        'id' => $location->id,
        'name' => 'Armário Atualizado',
    ]);
});

it('soft deletes a storage location without physical removal', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$location->id}");

    $response->assertStatus(200);
    expect($location->fresh()->deleted_at)->not->toBeNull();
    // The record still exists (soft-deleted)
    expect(StorageLocation::withTrashed()->find($location->id)->trashed())->toBeTrue();
    // Not found in normal queries
    expect(StorageLocation::find($location->id))->toBeNull();
});

it('returns 404 for a soft-deleted storage location', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$location->id}");

    $this->actingAs($this->adminA)->getJson("/api/storage-locations/{$location->id}")->assertStatus(404);
});

it('prevents admin of facility A from viewing or editing a location of facility B', function () {
    $locationB = StorageLocation::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->actingAs($this->adminA)->getJson("/api/storage-locations/{$locationB->id}")->assertStatus(403);
    $this->actingAs($this->adminA)->putJson("/api/storage-locations/{$locationB->id}", ['name' => 'Hack'])->assertStatus(403);
    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$locationB->id}")->assertStatus(403);
    expect($locationB->refresh()->name)->not->toBe('Hack');
});

it('allows nurse to view but not delete a storage location', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->nurseA)->getJson("/api/storage-locations/{$location->id}")->assertStatus(200);
    $this->actingAs($this->nurseA)->deleteJson("/api/storage-locations/{$location->id}")->assertStatus(403);
    expect($location->fresh()->deleted_at)->toBeNull();
});

it('seeds the 6 default storage locations for a facility', function () {
    $defaultCodes = ['cabinet_a1', 'cabinet_a3', 'cabinet_b2', 'fridge_01', 'safe_a02', 'central'];

    $response = $this->actingAs($this->adminA)->getJson('/api/storage-locations');

    $response->assertStatus(200);
    $codes = collect($response->json('data'))->pluck('code')->toArray();
    foreach ($defaultCodes as $code) {
        expect($codes)->toContain($code);
    }
});
