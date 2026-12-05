<?php

use App\Events\RecordAccessed;
use App\Models\Allergy;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    foreach (['admin', 'nurse', 'caregiver', 'nutritionist', 'kitchen', 'familiar'] as $role) {
        $this->{$role} = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
    }

    $this->withAllergies = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->withoutAllergies = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->otherFacility = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->peanut = Allergy::factory()->create(['name' => 'Amendoim']);
    $this->lactose = Allergy::factory()->create(['name' => 'Lactose']);
    $this->withAllergies->allergies()->attach($this->peanut->id, ['severity' => 'severe', 'notes' => 'anafilaxia']);
    $this->withAllergies->allergies()->attach($this->lactose->id, ['severity' => 'mild']);
    $this->otherFacility->allergies()->attach($this->peanut->id, ['severity' => 'mild']);

    $this->namesUrl = fn (array $ids) => '/api/allergies?'.http_build_query(['resident_ids' => $ids]);
});

it('returns only allergy names grouped by resident, with an empty list for a resident without allergies', function () {
    $response = $this->actingAs($this->caregiver)
        ->getJson(($this->namesUrl)([$this->withAllergies->id, $this->withoutAllergies->id]))
        ->assertOk()
        ->assertExactJson(['data' => [
            (string) $this->withAllergies->id => [
                ['id' => $this->peanut->id, 'name' => 'Amendoim'],
                ['id' => $this->lactose->id, 'name' => 'Lactose'],
            ],
            (string) $this->withoutAllergies->id => [],
        ]]);

    expect($response->getContent())->not->toContain('anafilaxia')
        ->not->toContain('severity');
});

it('leaves out residents of another facility, missing ids and soft deleted residents', function () {
    $deleted = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $deleted->allergies()->attach($this->lactose->id, ['severity' => 'mild']);
    $deleted->delete();

    $this->actingAs($this->nurse)
        ->getJson(($this->namesUrl)([$this->withoutAllergies->id, $this->otherFacility->id, 999999, $deleted->id]))
        ->assertOk()
        ->assertExactJson(['data' => [(string) $this->withoutAllergies->id => []]]);
});

it('answers an empty object when none of the ids can be read', function () {
    $response = $this->actingAs($this->admin)
        ->getJson(($this->namesUrl)([$this->otherFacility->id]))
        ->assertOk();

    // An object, never a JSON list, so the client can always look up by id.
    expect($response->getContent())->toBe('{"data":{}}');
});

it('lets the reading roles and the nutritionist use the batch lookup', function (string $role) {
    $this->actingAs($this->{$role})
        ->getJson(($this->namesUrl)([$this->withAllergies->id]))
        ->assertOk()
        ->assertJsonPath("data.{$this->withAllergies->id}.0.name", 'Amendoim');
})->with(['admin', 'nurse', 'caregiver', 'nutritionist']);

it('denies the batch lookup to other roles before validating the query', function (string $role) {
    $this->actingAs($this->{$role})
        ->getJson(($this->namesUrl)([$this->withAllergies->id]))
        ->assertForbidden();

    $this->getJson('/api/allergies')->assertForbidden();
})->with(['kitchen', 'familiar']);

it('keeps the resident allergy record closed to the nutritionist', function () {
    $this->actingAs($this->nutritionist)
        ->getJson("/api/residents/{$this->withAllergies->id}/allergies")
        ->assertForbidden();

    $this->postJson("/api/residents/{$this->withAllergies->id}/allergies", [
        'allergy_id' => Allergy::factory()->create()->id,
        'severity' => 'mild',
    ])->assertForbidden();

    $this->deleteJson("/api/residents/{$this->withAllergies->id}/allergies/{$this->peanut->id}")
        ->assertForbidden();
});

it('rejects a malformed list of ids', function (mixed $ids) {
    $this->actingAs($this->caregiver)
        ->getJson('/api/allergies?'.http_build_query(['resident_ids' => $ids]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('resident_ids');
})->with([
    'missing' => [null],
    'more than 100' => [range(1, 101)],
]);

it('rejects repeated or non-integer ids', function (array $ids) {
    $this->actingAs($this->caregiver)
        ->getJson(($this->namesUrl)($ids))
        ->assertUnprocessable();
})->with([
    'repeated' => [[1, 1]],
    'not an integer' => [['abc']],
]);

it('dispatches one RecordAccessed per resident returned and none for the ids left out', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->caregiver)
        ->getJson(($this->namesUrl)([$this->withAllergies->id, $this->withoutAllergies->id, $this->otherFacility->id]))
        ->assertOk();

    Event::assertDispatchedTimes(RecordAccessed::class, 2);
    foreach ([$this->withAllergies, $this->withoutAllergies] as $resident) {
        Event::assertDispatched(RecordAccessed::class, fn (RecordAccessed $event) => $event->modelClass === Allergy::class
            && $event->modelId === null
            && $event->residentId === (string) $resident->id
            && $event->userId === (string) $this->caregiver->id
            && $event->action === 'view');
    }
    Event::assertNotDispatched(RecordAccessed::class, fn (RecordAccessed $event) => $event->residentId === (string) $this->otherFacility->id);
});

it('dispatches no audit event for a rejected request', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->kitchen)->getJson(($this->namesUrl)([$this->withAllergies->id]))->assertForbidden();
    $this->actingAs($this->caregiver)->getJson(($this->namesUrl)(range(1, 101)))->assertUnprocessable();

    Event::assertNotDispatched(RecordAccessed::class);
});
