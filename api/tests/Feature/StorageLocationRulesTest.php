<?php

use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\StorageLocation;
use App\Models\User;
use App\Services\FacilityService;
use App\Services\StorageLocationService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();
    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);
});

function loc(Facility $facility, array $attrs = []): StorageLocation
{
    return StorageLocation::factory()->create(['facility_id' => $facility->id, ...$attrs]);
}

function med(StorageLocation $location, array $attrs = []): Medication
{
    return Medication::factory()->create([
        'facility_id' => $location->facility_id,
        'storage_location_id' => $location->id,
        ...$attrs,
    ]);
}

function runGeneralMigration(): void
{
    (require database_path('migrations/2026_11_27_000001_create_general_storage_location_for_facilities.php'))->up();
}

// --- general location ---

it('creates exactly one active general location with a new facility', function () {
    $facility = app(FacilityService::class)->create([...facilityPayloadForRules()]);

    $locations = StorageLocation::where('facility_id', $facility->id)->get();
    expect($locations)->toHaveCount(1)
        ->and($locations[0]->name)->toBe('Armário Geral')
        ->and($locations[0]->code)->toBe('general')
        ->and($locations[0]->icon)->toBe('shelves')
        ->and($locations[0]->is_active)->toBeTrue();
});

it('does not create the facility when the general location fails', function () {
    $this->mock(StorageLocationService::class)
        ->shouldReceive('createGeneral')->andThrow(new RuntimeException('boom'));

    expect(fn () => app(FacilityService::class)->create(facilityPayloadForRules()))->toThrow(RuntimeException::class);
    expect(Facility::where('name', 'Rules Facility')->exists())->toBeFalse();
});

it('does not recreate a deleted general location when the facility is updated', function () {
    $facility = app(FacilityService::class)->create(facilityPayloadForRules());
    StorageLocation::where('facility_id', $facility->id)->first()->delete();

    app(FacilityService::class)->update($facility, ['city' => 'Rio']);

    expect(StorageLocation::where('facility_id', $facility->id)->count())->toBe(0);
});

function facilityPayloadForRules(): array
{
    return [
        'name' => 'Rules Facility',
        'cnpj' => '12.345.678/0001-95',
        'address' => 'Rua das Flores, 123',
        'city' => 'São Paulo',
        'state' => 'SP',
        'phone' => '(11) 99999-9999',
        'email' => 'rules@example.com',
    ];
}

it('migration creates the general location only for facilities without an active location', function () {
    $empty = Facility::factory()->create();
    $onlyInactive = Facility::factory()->create();
    loc($onlyInactive, ['is_active' => false]);
    $deletedOnly = Facility::factory()->create();
    loc($deletedOnly)->delete();
    $has = Facility::factory()->create();
    $existing = loc($has, ['code' => 'mine']);
    $closedFacility = Facility::factory()->create();
    $closedFacility->forceFill(['closed_at' => now()])->save();

    runGeneralMigration();

    foreach ([$empty, $onlyInactive, $deletedOnly] as $facility) {
        expect(StorageLocation::where('facility_id', $facility->id)->where('name', 'Armário Geral')->where('is_active', true)->count())->toBe(1);
    }
    expect(StorageLocation::where('facility_id', $has->id)->pluck('id')->all())->toBe([$existing->id])
        ->and(StorageLocation::where('facility_id', $closedFacility->id)->count())->toBe(0);
});

it('migration uses general_2 when general is taken by a soft-deleted row and is idempotent', function () {
    $facility = Facility::factory()->create();
    loc($facility, ['code' => 'general'])->delete();
    loc($facility, ['code' => 'general_2'])->delete();

    runGeneralMigration();
    runGeneralMigration();

    $codes = StorageLocation::where('facility_id', $facility->id)->where('is_active', true)->pluck('code')->all();
    expect($codes)->toBe(['general_3']);
});

it('picks the general code without case, like the MySQL/MariaDB unique index', function () {
    // An inactive or deleted GENERAL already takes "general" under the default collation.
    expect(StorageLocationService::freeGeneralCode(['GENERAL']))->toBe('general_2')
        ->and(StorageLocationService::freeGeneralCode(['General', 'GENERAL_2']))->toBe('general_3')
        ->and(StorageLocationService::freeGeneralCode(['cabinet_a1']))->toBe('general');

    $facility = Facility::factory()->create();
    loc($facility, ['code' => 'GENERAL', 'is_active' => false]);

    runGeneralMigration();

    expect(StorageLocation::where('facility_id', $facility->id)->where('is_active', true)->pluck('code')->all())
        ->toBe(['general_2']);
});

it('reassigns only medications still linked to the source and counts only those', function () {
    $source = loc($this->facilityA);
    $target = loc($this->facilityA);
    $elsewhere = loc($this->facilityA);
    $stays = med($source);
    // Moved to another location after being picked (a concurrent reassignment).
    $movedMeanwhile = med($elsewhere);
    Event::fake([RecordModified::class]);

    $moved = app(StorageLocationService::class)->reassign($source, $target, [$stays->id, $movedMeanwhile->id], $this->adminA);

    expect($moved)->toBe([$stays->id])
        ->and($stays->fresh()->storage_location_id)->toBe($target->id)
        ->and($movedMeanwhile->fresh()->storage_location_id)->toBe($elsewhere->id);
    Event::assertDispatchedTimes(RecordModified::class, 1);
});

// --- linked_medications_count ---

it('counts linked medications including discontinued and zero balance, not deleted nor foreign ones', function () {
    $location = loc($this->facilityA);
    loc($this->facilityA);
    med($location);
    med($location, ['stock_quantity' => 0]);
    $discontinued = Medication::factory()->discontinued()->create(['facility_id' => $this->facilityA->id, 'storage_location_id' => $location->id]);
    med($location)->delete();
    Medication::factory()->create(['facility_id' => $this->facilityB->id, 'storage_location_id' => $location->id]);

    expect($discontinued->exists)->toBeTrue();
    $this->actingAs($this->adminA)->getJson("/api/storage-locations/{$location->id}")
        ->assertOk()->assertJsonPath('data.linked_medications_count', 3);

    $list = $this->actingAs($this->adminA)->getJson('/api/storage-locations')->assertOk()->json('data');
    expect(collect($list)->firstWhere('id', $location->id)['linked_medications_count'])->toBe(3);
});

// --- delete ---

it('blocks deleting a location with medications (409) without events', function () {
    $location = loc($this->facilityA);
    loc($this->facilityA);
    med($location);
    med($location);
    Event::fake();

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$location->id}")
        ->assertStatus(409)
        ->assertExactJson([
            'code' => 'STORAGE_LOCATION_HAS_MEDICATIONS',
            'message' => 'The storage location has linked medications. Move them to another storage location first.',
            'linked_medications_count' => 2,
        ]);

    expect(StorageLocation::find($location->id))->not->toBeNull();
    Event::assertNotDispatched(RecordModified::class);
});

it('deletes an empty location and dispatches the delete event', function () {
    $location = loc($this->facilityA);
    loc($this->facilityA);
    Event::fake();

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$location->id}")->assertOk();

    expect(StorageLocation::find($location->id))->toBeNull();
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelId === (string) $location->id && $e->action === 'delete');
});

it('keeps the delete policy: non-admin and other facility get 403', function () {
    $location = loc($this->facilityA);
    loc($this->facilityA);

    $this->actingAs($this->nurseA)->deleteJson("/api/storage-locations/{$location->id}")->assertForbidden();
    $this->actingAs($this->adminB)->deleteJson("/api/storage-locations/{$location->id}")->assertForbidden();
    expect(StorageLocation::find($location->id))->not->toBeNull();
});

// --- deactivation ---

it('blocks deactivating a location with medications only on the transition', function (mixed $inactive) {
    $location = loc($this->facilityA);
    loc($this->facilityA);
    med($location);
    Event::fake();

    // The boolean rule accepts false, 0 and "0": all of them deactivate.
    $this->actingAs($this->adminA)->putJson("/api/storage-locations/{$location->id}", ['is_active' => $inactive])
        ->assertStatus(409)
        ->assertJsonPath('code', 'STORAGE_LOCATION_HAS_MEDICATIONS')
        ->assertJsonPath('linked_medications_count', 1);

    expect($location->fresh()->is_active)->toBeTrue();
    Event::assertNotDispatched(RecordModified::class);
})->with([false, 0, '0']);

it('allows renaming an already inactive location with legacy links, and free reactivation', function () {
    $location = loc($this->facilityA, ['is_active' => false]);
    med($location);

    $this->actingAs($this->adminA)->patchJson("/api/storage-locations/{$location->id}", ['name' => 'Renamed', 'is_active' => false])
        ->assertOk()->assertJsonPath('data.name', 'Renamed')->assertJsonPath('data.linked_medications_count', 1);

    $this->actingAs($this->adminA)->patchJson("/api/storage-locations/{$location->id}", ['is_active' => true])
        ->assertOk()->assertJsonPath('data.is_active', true);
});

it('allows renaming an active location with medications while keeping it active', function () {
    $location = loc($this->facilityA);
    med($location);

    $this->actingAs($this->nurseA)->patchJson("/api/storage-locations/{$location->id}", ['name' => 'New', 'is_active' => true])
        ->assertOk();
});

it('deactivates an empty location when another active one exists', function () {
    $location = loc($this->facilityA);
    loc($this->facilityA);

    $this->actingAs($this->adminA)->putJson("/api/storage-locations/{$location->id}", ['is_active' => false])->assertOk();

    expect($location->fresh()->is_active)->toBeFalse();
});

// --- last active ---

it('blocks deactivating or deleting the last active location', function () {
    $only = loc($this->facilityA);
    loc($this->facilityA, ['is_active' => false]);
    loc($this->facilityB); // other facility's active location does not count
    Event::fake();

    $expected = [
        'code' => 'STORAGE_LOCATION_LAST_ACTIVE',
        'message' => 'The facility must keep at least one active storage location.',
    ];
    $this->actingAs($this->adminA)->putJson("/api/storage-locations/{$only->id}", ['is_active' => false])
        ->assertStatus(409)->assertExactJson($expected);
    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$only->id}")
        ->assertStatus(409)->assertExactJson($expected);

    expect($only->fresh()->is_active)->toBeTrue()->and($only->fresh()->deleted_at)->toBeNull();
    Event::assertNotDispatched(RecordModified::class);
});

it('does not count soft-deleted locations as another active one', function () {
    $only = loc($this->facilityA);
    loc($this->facilityA)->delete();

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$only->id}")
        ->assertStatus(409)->assertJsonPath('code', 'STORAGE_LOCATION_LAST_ACTIVE');
});

it('checks linked medications before the last active rule', function () {
    $only = loc($this->facilityA);
    med($only);

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$only->id}")
        ->assertStatus(409)->assertJsonPath('code', 'STORAGE_LOCATION_HAS_MEDICATIONS');
});

it('allows deleting an empty inactive location with a single active one', function () {
    loc($this->facilityA);
    $inactive = loc($this->facilityA, ['is_active' => false]);

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$inactive->id}")->assertOk();
});

it('allows deleting an empty active location when a second active one exists', function () {
    $a = loc($this->facilityA);
    loc($this->facilityA);

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$a->id}")->assertOk();
});

// --- reassign ---

it('reassigns all medications preserving balance, unit, lot and expiration, then allows delete', function () {
    $source = loc($this->facilityA);
    $target = loc($this->facilityA);
    $one = med($source, ['stock_quantity' => 12.5, 'lot_number' => 'L1', 'expiration_date' => '2030-01-01']);
    $zero = med($source, ['stock_quantity' => 0]);
    $disc = Medication::factory()->discontinued()->create(['facility_id' => $this->facilityA->id, 'storage_location_id' => $source->id]);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/storage-locations/{$source->id}/reassign", ['target_storage_location_id' => $target->id])
        ->assertOk()
        ->assertExactJson(['moved_count' => 3, 'linked_medications_count' => 0]);

    $moved = $one->fresh();
    expect($moved->storage_location_id)->toBe($target->id)
        ->and($moved->stock_quantity)->toBe($one->stock_quantity)
        ->and($moved->stock_unit)->toBe($one->stock_unit)
        ->and($moved->lot_number)->toBe('L1')
        ->and($moved->expiration_date->toDateString())->toBe('2030-01-01')
        ->and($zero->fresh()->storage_location_id)->toBe($target->id)
        ->and($disc->fresh()->storage_location_id)->toBe($target->id);
    foreach ([$one, $zero, $disc] as $medication) {
        Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === Medication::class
            && $e->modelId === (string) $medication->id && $e->action === 'update' && $e->userId === (string) $this->nurseA->id);
    }

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$source->id}")->assertOk();
});

it('reassigns only the chosen medications', function () {
    $source = loc($this->facilityA);
    $target = loc($this->facilityA);
    $a = med($source);
    $b = med($source);
    Event::fake();

    $this->actingAs($this->adminA)
        ->postJson("/api/storage-locations/{$source->id}/reassign", [
            'target_storage_location_id' => $target->id,
            'medication_ids' => [$a->id],
        ])
        ->assertOk()->assertExactJson(['moved_count' => 1, 'linked_medications_count' => 1]);

    expect($a->fresh()->storage_location_id)->toBe($target->id)->and($b->fresh()->storage_location_id)->toBe($source->id);
    Event::assertDispatchedTimes(RecordModified::class, 1);
});

it('rejects invalid targets with 422', function (string $case) {
    $source = loc($this->facilityA);
    $med = med($source);
    $target = match ($case) {
        'inactive' => loc($this->facilityA, ['is_active' => false]),
        'deleted' => tap(loc($this->facilityA))->delete(),
        'other facility' => loc($this->facilityB),
        'same' => $source,
    };
    Event::fake();

    $this->actingAs($this->adminA)
        ->postJson("/api/storage-locations/{$source->id}/reassign", ['target_storage_location_id' => $target->id])
        ->assertStatus(422)->assertJsonValidationErrors('target_storage_location_id');

    expect($med->fresh()->storage_location_id)->toBe($source->id);
    Event::assertNotDispatched(RecordModified::class);
})->with(['inactive', 'deleted', 'other facility', 'same']);

it('requires the target', function () {
    $source = loc($this->facilityA);

    $this->actingAs($this->adminA)->postJson("/api/storage-locations/{$source->id}/reassign", [])
        ->assertStatus(422)->assertJsonValidationErrors('target_storage_location_id');
});

it('rejects medications not linked to the source or from another facility with 422', function () {
    $source = loc($this->facilityA);
    $target = loc($this->facilityA);
    $own = med($source);
    $elsewhere = med($target);
    $foreign = med(loc($this->facilityB));
    $deleted = med($source);
    $deleted->delete();

    foreach ([$elsewhere, $foreign, $deleted] as $bad) {
        $this->actingAs($this->adminA)
            ->postJson("/api/storage-locations/{$source->id}/reassign", [
                'target_storage_location_id' => $target->id,
                'medication_ids' => [$own->id, $bad->id],
            ])
            ->assertStatus(422)->assertJsonValidationErrors('medication_ids.1');
    }

    expect($own->fresh()->storage_location_id)->toBe($source->id)
        ->and($foreign->fresh()->storage_location_id)->not->toBe($target->id);
});

it('blocks reassignment for guests', function () {
    $this->postJson('/api/storage-locations/1/reassign', [])->assertUnauthorized();
});

it('forbids reassignment for roles without permission and across facilities', function () {
    $source = loc($this->facilityA);
    $target = loc($this->facilityA);
    $med = med($source);
    $payload = ['target_storage_location_id' => $target->id];

    $this->actingAs($this->caregiverA)->postJson("/api/storage-locations/{$source->id}/reassign", $payload)->assertForbidden();
    $this->actingAs($this->adminB)->postJson("/api/storage-locations/{$source->id}/reassign", $payload)->assertForbidden();

    expect($med->fresh()->storage_location_id)->toBe($source->id);
});
