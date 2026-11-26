<?php

use App\Enums\AnthropometricStatus;
use App\Enums\UserRole;
use App\Events\RecordModified;
use App\Models\AnthropometricMeasurement;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->travelTo(now()->setTime(15, 0));
    $this->seed(PermissionSeeder::class);
    $this->resident = Resident::factory()->create(['facility_id' => Facility::factory()]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->resident->facility_id]);
    $this->history = "/api/residents/{$this->resident->id}/anthropometric-measurements";
    $this->measurement = $this->resident->anthropometricMeasurements()->create([
        'recorded_by' => $this->nurse->id,
        'measured_at' => now()->subDay(),
        'weight_kg' => 75,
        'height_cm' => 170,
        'bmi' => 26,
    ]);
    $this->url = "{$this->history}/{$this->measurement->id}/invalidate";
    $this->reason = 'Entered the wrong weight';
    $this->replacement = [
        'measured_at' => now()->toISOString(),
        'weight_kg' => 57,
        'height_cm' => 162,
        'is_estimated' => true,
        'notes' => 'Corrected weight',
    ];
});

it('marks the record definitively and preserves it in the opt-in history', function () {
    Event::fake([RecordModified::class]);

    $this->actingAs($this->nurse)->postJson($this->url, ['reason' => $this->reason])
        ->assertOk()
        ->assertJsonPath('data.measurement.status', 'entered_in_error')
        ->assertJsonPath('data.measurement.invalidated_at', now()->toISOString())
        ->assertJsonPath('data.measurement.invalidation_reason', $this->reason)
        ->assertJsonPath('data.measurement.invalidated_by', ['id' => $this->nurse->id, 'name' => $this->nurse->name])
        ->assertJsonPath('data.measurement.replaced_by', null)
        ->assertJsonPath('data.replacement', null);

    $this->getJson($this->history)->assertOk()->assertJsonCount(0, 'data');
    $this->getJson("{$this->history}?include_invalid=false")->assertOk()->assertJsonCount(0, 'data');
    $this->getJson("{$this->history}?include_invalid=true")->assertOk()
        ->assertJsonPath('data.0.id', $this->measurement->id)
        ->assertJsonPath('data.0.status', 'entered_in_error');
    $this->getJson("{$this->history}?include_invalid=invalid")->assertUnprocessable()
        ->assertJsonValidationErrors('include_invalid');
    $this->getJson("{$this->history}/latest")->assertOk()->assertJsonPath('data', null);

    $this->postJson($this->url, ['reason' => 'A different reason', 'replacement' => $this->replacement])
        ->assertUnprocessable()->assertJsonValidationErrors('measurement');
    expect($this->measurement->fresh()->invalidation_reason)->toBe($this->reason);
    $this->assertDatabaseCount('anthropometric_measurements', 1);
    Event::assertDispatchedTimes(RecordModified::class, 1);
});

it('atomically creates a linked replacement and audits both writes', function () {
    Event::fake([RecordModified::class]);

    $response = $this->actingAs($this->nurse)->postJson($this->url, [
        'reason' => $this->reason,
        'replacement' => $this->replacement + ['bmi' => 1, 'replaces_id' => 999],
    ])->assertOk()->assertJsonPath('data.measurement.status', 'entered_in_error')
        ->assertJsonPath('data.replacement.status', 'valid')
        ->assertJsonPath('data.replacement.bmi', 21.7)
        ->assertJsonPath('data.replacement.is_estimated', true);

    $replacementId = $response->json('data.replacement.id');
    $replacementLink = ['id' => $replacementId, 'measured_at' => now()->toISOString(), 'weight_kg' => 57];
    $originalLink = ['id' => $this->measurement->id, 'measured_at' => now()->subDay()->toISOString(), 'weight_kg' => 75];
    $response->assertJsonPath('data.measurement.replaced_by', $replacementLink)
        ->assertJsonPath('data.replacement.replaces', $originalLink);
    $this->assertDatabaseHas('anthropometric_measurements', ['id' => $replacementId, 'replaces_id' => $this->measurement->id]);

    $this->getJson("{$this->history}?from=".now()->toDateString())->assertOk()->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.replaces', $originalLink);
    $this->getJson("{$this->history}?include_invalid=1")->assertOk()->assertJsonCount(2, 'data')
        ->assertJsonPath('data.1.replaced_by', $replacementLink);

    foreach (['invalidate' => $this->measurement->id, 'create' => $replacementId] as $action => $id) {
        Event::assertDispatched(RecordModified::class, fn ($event) => $event->modelClass === AnthropometricMeasurement::class
            && $event->modelId === (string) $id
            && $event->residentId === (string) $this->resident->id
            && $event->userId === (string) $this->nurse->id
            && $event->action === $action);
    }
    Event::assertDispatchedTimes(RecordModified::class, 2);
});

it('rejects invalid input before making any changes', function (array $body, string $field) {
    $this->actingAs($this->nurse)->postJson($this->url, $body)
        ->assertUnprocessable()->assertJsonValidationErrors($field);
    expect($this->measurement->fresh()->status)->toBe(AnthropometricStatus::Valid);
    $this->assertDatabaseCount('anthropometric_measurements', 1);
})->with([
    'missing reason' => [[], 'reason'],
    'short reason' => [['reason' => 'Oops'], 'reason'],
    'long reason' => [['reason' => str_repeat('a', 256)], 'reason'],
    'missing replacement weight' => [['reason' => 'Wrong number', 'replacement' => ['height_cm' => 160]], 'replacement.weight_kg'],
]);

it('validates replacement weight using the creation rules', function () {
    $this->actingAs($this->nurse)->postJson($this->url, [
        'reason' => $this->reason,
        'replacement' => array_replace($this->replacement, ['weight_kg' => 250.1]),
    ])->assertUnprocessable()->assertJsonValidationErrors('replacement.weight_kg');
    expect($this->measurement->fresh()->status)->toBe(AnthropometricStatus::Valid);
    $this->assertDatabaseCount('anthropometric_measurements', 1);
});

it('rolls back the marking and audit if saving the replacement fails', function () {
    Event::fake([RecordModified::class]);
    $statusDuringCreation = null;
    AnthropometricMeasurement::creating(function () use (&$statusDuringCreation) {
        $statusDuringCreation = $this->measurement->fresh()->status;
        throw new RuntimeException('Replacement write failed.');
    });

    $this->actingAs($this->nurse)->postJson($this->url, [
        'reason' => $this->reason, 'replacement' => $this->replacement,
    ])->assertServerError();

    expect($statusDuringCreation)->toBe(AnthropometricStatus::EnteredInError);
    $original = $this->measurement->fresh();
    expect($original->status)->toBe(AnthropometricStatus::Valid)
        ->and($original->invalidated_at)->toBeNull()
        ->and($original->invalidated_by)->toBeNull()
        ->and($original->invalidation_reason)->toBeNull();
    $this->assertDatabaseCount('anthropometric_measurements', 1);
    Event::assertNotDispatched(RecordModified::class);
});

it('rejects a correction when the bound record becomes invalid before the conditional update', function () {
    $staleStatus = null;
    AnthropometricMeasurement::retrieved(function (AnthropometricMeasurement $measurement) use (&$staleStatus) {
        $staleStatus = $measurement->status;
        DB::table('anthropometric_measurements')->where('id', $measurement->id)
            ->where('status', 'valid')->update([
                'status' => 'entered_in_error',
                'invalidated_at' => now(),
                'invalidated_by' => $this->nurse->id,
                'invalidation_reason' => 'Marked by another request',
            ]);
    });
    Event::fake([RecordModified::class]);

    $this->actingAs($this->nurse)->postJson($this->url, [
        'reason' => $this->reason, 'replacement' => $this->replacement,
    ])->assertUnprocessable()->assertJsonValidationErrors('measurement');

    expect($staleStatus)->toBe(AnthropometricStatus::Valid);
    $this->assertDatabaseHas('anthropometric_measurements', [
        'id' => $this->measurement->id, 'invalidation_reason' => 'Marked by another request',
    ]);
    $this->assertDatabaseCount('anthropometric_measurements', 1);
    Event::assertNotDispatched(RecordModified::class);
});

it('skips marked measurements in both latest positions and recomputes the change', function () {
    $measurements = $this->resident->anthropometricMeasurements();
    $earliest = $measurements->create([
        'recorded_by' => $this->nurse->id, 'measured_at' => now()->subDays(2),
        'weight_kg' => 70, 'height_cm' => 170, 'bmi' => 24.2,
    ]);
    $latest = $measurements->create([
        'recorded_by' => $this->nurse->id, 'measured_at' => now(),
        'weight_kg' => 80, 'height_cm' => 170, 'bmi' => 27.7,
    ]);

    $this->actingAs($this->nurse)->postJson("{$this->history}/{$latest->id}/invalidate", ['reason' => $this->reason])->assertOk();
    $this->getJson("{$this->history}/latest")->assertOk()
        ->assertJsonPath('data.current.id', $this->measurement->id)
        ->assertJsonPath('data.previous.id', $earliest->id)
        ->assertJsonPath('data.change', ['weight_kg' => 5, 'percent' => 7.1]);

    $this->postJson("{$this->history}/{$earliest->id}/invalidate", ['reason' => $this->reason])->assertOk();
    $this->getJson("{$this->history}/latest")->assertOk()
        ->assertJsonPath('data.current.id', $this->measurement->id)
        ->assertJsonPath('data.previous', null)
        ->assertJsonPath('data.change', null);
});

it('permits only the authorized roles in the facility', function (string $role, int $status) {
    $user = User::factory()->create(['facility_id' => $this->resident->facility_id]);
    $user->assignRole(UserRole::rolesToAssign($role));

    $this->actingAs($user)->postJson($this->url, ['reason' => $this->reason])->assertStatus($status);
})->with([['nurse', 200], ['head_nurse', 200], ['admin', 200], ['caregiver', 403]]);

it('hides records outside the facility even from administrators', function (string $role) {
    $user = User::factory()->withRole($role)->create(['facility_id' => Facility::factory()]);
    $this->actingAs($user)->postJson($this->url, ['reason' => $this->reason])->assertNotFound();
    expect($this->measurement->fresh()->status)->toBe(AnthropometricStatus::Valid);
})->with(['admin', 'nurse']);

it('rejects unauthenticated requests and scopes the measurement to the resident', function () {
    $otherResident = Resident::factory()->create(['facility_id' => $this->resident->facility_id]);
    $this->postJson($this->url, ['reason' => $this->reason])->assertUnauthorized();
    $this->actingAs($this->nurse)
        ->postJson("/api/residents/{$otherResident->id}/anthropometric-measurements/{$this->measurement->id}/invalidate", ['reason' => $this->reason])
        ->assertNotFound();
    expect($this->measurement->fresh()->status)->toBe(AnthropometricStatus::Valid);
});
