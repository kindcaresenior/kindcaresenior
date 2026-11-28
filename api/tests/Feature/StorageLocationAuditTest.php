<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\StorageLocation;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->storageLocationA = StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
});

it('GET storage-locations generates an audit log (view, no model id)', function () {
    Event::fake();

    $this->actingAs($this->adminA)->getJson('/api/storage-locations');

    Event::assertDispatched(RecordAccessed::class, function ($event) {
        return $event->modelClass === StorageLocation::class
            && is_null($event->modelId)
            && is_null($event->residentId)
            && $event->userId === (string) $this->adminA->id
            && $event->action === 'view';
    });
});

it('GET single storage-location generates an audit log (view with model id)', function () {
    Event::fake();

    $this->actingAs($this->adminA)->getJson("/api/storage-locations/{$this->storageLocationA->id}");

    Event::assertDispatched(RecordAccessed::class, function ($event) {
        return $event->modelClass === StorageLocation::class
            && $event->modelId === (string) $this->storageLocationA->id
            && is_null($event->residentId)
            && $event->userId === (string) $this->adminA->id
            && $event->action === 'view';
    });
});

it('POST storage-location generates an audit log (create)', function () {
    Event::fake();

    $this->actingAs($this->adminA)->postJson('/api/storage-locations', [
        'name' => 'Novo Local',
        'code' => 'new_loc',
    ]);

    Event::assertDispatched(RecordModified::class, function ($event) {
        return $event->modelClass === StorageLocation::class
            && is_null($event->residentId)
            && $event->userId === (string) $this->adminA->id
            && $event->action === 'create';
    });
});

it('PUT storage-location generates an audit log (update)', function () {
    Event::fake();

    $this->actingAs($this->adminA)->putJson("/api/storage-locations/{$this->storageLocationA->id}", [
        'name' => 'Local Atualizado',
    ]);

    Event::assertDispatched(RecordModified::class, function ($event) {
        return $event->modelClass === StorageLocation::class
            && $event->modelId === (string) $this->storageLocationA->id
            && is_null($event->residentId)
            && $event->userId === (string) $this->adminA->id
            && $event->action === 'update';
    });
});

it('DELETE storage-location generates an audit log (delete)', function () {
    // The facility must keep another active location (TASK-731a).
    StorageLocation::factory()->create(['facility_id' => $this->facilityA->id]);
    Event::fake();

    $this->actingAs($this->adminA)->deleteJson("/api/storage-locations/{$this->storageLocationA->id}");

    Event::assertDispatched(RecordModified::class, function ($event) {
        return $event->modelClass === StorageLocation::class
            && $event->modelId === (string) $this->storageLocationA->id
            && is_null($event->residentId)
            && $event->userId === (string) $this->adminA->id
            && $event->action === 'delete';
    });
});
