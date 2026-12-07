<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Allergy;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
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

    $this->allergy = Allergy::factory()->create();
});

it('lists the global catalog for writers without accessing resident records', function () {
    Allergy::query()->delete();
    $z = Allergy::factory()->create(['name' => 'Zinc', 'category' => null]);
    $a = Allergy::factory()->create(['name' => 'Aspirin', 'category' => null]);
    Event::fake([RecordAccessed::class]);

    $nurseB = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityB->id]);
    // The catalog is global, so writers in both facilities see the same names.
    foreach ([$this->adminA, $this->nurseA, $nurseB] as $user) {
        $this->actingAs($user)->getJson('/api/allergy-catalog')->assertOk()
            ->assertExactJson(['data' => [
                ['id' => $a->id, 'name' => 'Aspirin', 'category' => null],
                ['id' => $z->id, 'name' => 'Zinc', 'category' => null],
            ]]);
    }

    foreach ([$this->caregiverA, $this->familiar] as $user) {
        $this->actingAs($user)->getJson('/api/allergy-catalog')
            ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    }
    Event::assertNotDispatched(RecordAccessed::class);
});

it('associates an allergy with a resident including severity', function () {
    $count = Allergy::count();
    $payload = [
        'allergy_id' => $this->allergy->id,
        'severity' => 'severe',
        'notes' => 'anafilaxia',
        'identified_at' => '2024-01-15',
    ];

    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/allergies", $payload);

    $response->assertStatus(201)
        ->assertJsonFragment(['name' => $this->allergy->name])
        ->assertJsonPath('data.severity', 'severe')
        ->assertJsonPath('data.identified_at', '2024-01-15');

    $this->assertDatabaseHas('allergy_resident', [
        'resident_id' => $this->residentA->id,
        'allergy_id' => $this->allergy->id,
        'severity' => 'severe',
        'notes' => 'anafilaxia',
        'identified_at' => '2024-01-15',
    ]);
    expect(Allergy::count())->toBe($count);
});

it('rejects a duplicate allergy for the same resident', function () {
    $this->residentA->allergies()->attach($this->allergy->id, ['severity' => 'mild']);

    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/allergies", [
            'allergy_id' => $this->allergy->id,
            'severity' => 'moderate',
        ]);

    $response->assertStatus(422);
});

it('caregiver can list but not write', function () {
    $list = $this->actingAs($this->caregiverA)
        ->getJson("/api/residents/{$this->residentA->id}/allergies");
    $list->assertStatus(200);

    $create = $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/allergies", [
            'allergy_id' => $this->allergy->id,
            'severity' => 'mild',
        ]);
    $create->assertStatus(403);
});

it('family members cannot access allergies', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson("/api/residents/{$this->residentA->id}/allergies");

    $response->assertStatus(403);
});

it('enforces facility isolation for administrators', function () {
    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentB->id}/allergies");

    $response->assertStatus(403);
});

it('allows a nurse to remove an association', function () {
    $this->residentA->allergies()->attach($this->allergy->id, ['severity' => 'mild']);

    $response = $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/allergies/{$this->allergy->id}");

    $response->assertStatus(200);

    $this->assertDatabaseMissing('allergy_resident', [
        'resident_id' => $this->residentA->id,
        'allergy_id' => $this->allergy->id,
    ]);
});

it('dispatches RecordAccessed when listing allergies', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/allergies");

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === Allergy::class
            && $event->action === 'view'
            && $event->residentId == $this->residentA->id;
    });
});

it('dispatches RecordModified create on association', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/allergies", [
            'allergy_id' => $this->allergy->id,
            'severity' => 'mild',
        ]);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelId == $this->allergy->id;
    });
});

it('dispatches RecordModified delete on removal', function () {
    $this->residentA->allergies()->attach($this->allergy->id, ['severity' => 'mild']);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/allergies/{$this->allergy->id}");

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'delete'
            && $event->modelId == $this->allergy->id;
    });
});

it('enforces the database uniqueness constraint', function () {
    $this->residentA->allergies()->attach($this->allergy->id, ['severity' => 'mild']);

    $this->expectException(QueryException::class);

    DB::table('allergy_resident')->insert([
        'resident_id' => $this->residentA->id,
        'allergy_id' => $this->allergy->id,
        'severity' => 'moderate',
        'created_at' => now(),
        'updated_at' => now(),
    ]);
});
