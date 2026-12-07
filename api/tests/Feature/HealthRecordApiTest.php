<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\HealthRecord;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->otherUser = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
});

it('supports the full health record CRUD lifecycle', function () {
    $create = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'Hipertensão',
            'description' => 'Controlada com medicamento',
            'diagnosed_at' => '2020-01-01',
            'status' => 'active',
        ]);
    $create->assertStatus(201)->assertJsonPath('data.condition', 'Hipertensão');

    $id = $create->json('data.id');

    $list = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/health-records");
    $list->assertStatus(200)->assertJsonFragment(['condition' => 'Hipertensão']);

    $update = $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/health-records/{$id}", [
            'condition' => 'Hipertensão estágio 2',
            'status' => 'in_monitoring',
        ]);
    $update->assertStatus(200)->assertJsonPath('data.condition', 'Hipertensão estágio 2');

    $this->assertDatabaseHas('health_records', [
        'id' => $id,
        'condition' => 'Hipertensão estágio 2',
        'status' => 'in_monitoring',
    ]);

    $delete = $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/health-records/{$id}");
    $delete->assertStatus(200);

    $this->assertSoftDeleted('health_records', ['id' => $id]);
});

it('author_id is always the authenticated user', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'Diabetes',
            'author_id' => $this->otherUser->id,
            'resident_id' => $this->residentB->id,
        ]);
    $response->assertStatus(201);

    $id = $response->json('data.id');

    $this->assertDatabaseHas('health_records', [
        'id' => $id,
        'author_id' => $this->nurseA->id,
        'resident_id' => $this->residentA->id,
    ]);
    $this->assertDatabaseMissing('health_records', [
        'id' => $id,
        'author_id' => $this->otherUser->id,
    ]);
});

it('caregiver can list but not write', function () {
    $list = $this->actingAs($this->caregiverA)
        ->getJson("/api/residents/{$this->residentA->id}/health-records");
    $list->assertStatus(200);

    $create = $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'Asma',
        ]);
    $create->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('validates a health record update before checking the write role', function () {
    $record = HealthRecord::factory()->create(['resident_id' => $this->residentA->id]);

    $this->actingAs($this->caregiverA)
        ->patchJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}", ['category' => 'invalid'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('category');
});

it('family member does not access health records', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson("/api/residents/{$this->residentA->id}/health-records");

    $response->assertStatus(403);
});

it('enforces facility isolation', function () {
    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentB->id}/health-records");

    $response->assertStatus(403);
});

it('dispatches RecordAccessed when listing health records', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/health-records");

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === HealthRecord::class
            && $event->action === 'view'
            && $event->residentId == $this->residentA->id;
    });
});

it('dispatches RecordModified on creation', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", ['condition' => 'Asma']);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelClass === HealthRecord::class;
    });
});

it('dispatches RecordModified on update', function () {
    $record = HealthRecord::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}", [
            'condition' => 'Nova condição',
        ]);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($record) {
        return $event->action === 'update'
            && $event->modelId == $record->id;
    });
});

it('dispatches RecordModified on deletion', function () {
    $record = HealthRecord::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}");

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($record) {
        return $event->action === 'delete'
            && $event->modelId == $record->id;
    });
});

it('soft delete does not remove from database', function () {
    $record = HealthRecord::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('health_records', ['id' => $record->id]);
});

it('update clears nullable fields sent as null', function () {
    $record = HealthRecord::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'description' => 'antiga',
        'diagnosed_at' => '2020-01-01',
    ]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}", [
            'description' => null,
            'diagnosed_at' => null,
        ])
        ->assertStatus(200);

    $this->assertDatabaseHas('health_records', [
        'id' => $record->id,
        'description' => null,
        'diagnosed_at' => null,
    ]);
});

it('supports PATCH in addition to PUT', function () {
    $record = HealthRecord::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->patchJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}", [
            'condition' => 'Atualizado via PATCH',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.condition', 'Atualizado via PATCH');
});

it('stores and returns the structured category', function () {
    $create = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'Colecistectomia',
            'category' => 'surgery_hospitalization',
        ]);
    $create->assertStatus(201)->assertJsonPath('data.category', 'surgery_hospitalization');

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/health-records/{$create->json('data.id')}", [
            'category' => 'exam',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.category', 'exam');

    $this->assertDatabaseHas('health_records', ['id' => $create->json('data.id'), 'category' => 'exam']);
});

it('defaults the category to other and never infers it from the text', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'Sem cirurgia prévia',
        ])
        ->assertStatus(201)
        ->assertJsonPath('data.category', 'other');
});

it('rejects an invalid category and a null category on update', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'X',
            'category' => 'surgery',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors('category');

    $record = HealthRecord::factory()->create(['resident_id' => $this->residentA->id]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/health-records/{$record->id}", ['category' => null])
        ->assertStatus(422)
        ->assertJsonValidationErrors('category');
});

it('does not let a caregiver set the category', function () {
    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/health-records", [
            'condition' => 'X',
            'category' => 'exam',
        ])
        ->assertStatus(403);
});
