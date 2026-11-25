<?php

use App\Enums\AnthropometricStatus;
use App\Enums\UserRole;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AnthropometricMeasurement;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->freezeSecond();
    $this->seed(PermissionSeeder::class);
    $this->resident = Resident::factory()->create(['facility_id' => Facility::factory()]);
    $this->user = User::factory()->withRole('nurse')->create(['facility_id' => $this->resident->facility_id]);
    $this->url = "/api/residents/{$this->resident->id}/anthropometric-measurements";
    $this->body = ['measured_at' => now()->toISOString(), 'weight_kg' => 75.4, 'height_cm' => 170];
});

it('creates a valid measurement with server-calculated BMI and authenticated attribution', function () {
    Event::fake([RecordModified::class]);

    $response = $this->actingAs($this->user)->postJson($this->url, $this->body + [
        'bmi' => 1,
        'status' => 'entered_in_error',
        'resident_id' => 999,
        'recorded_by' => 999,
        'is_estimated' => true,
        'notes' => 'Measured with clothes on',
    ])->assertCreated()->assertExactJson([
        'data' => [
            'id' => 1,
            'measured_at' => now()->toISOString(),
            'weight_kg' => 75.4,
            'height_cm' => 170,
            'bmi' => 26.1,
            'is_estimated' => true,
            'notes' => 'Measured with clothes on',
            'status' => 'valid',
            'recorded_by' => ['id' => $this->user->id, 'name' => $this->user->name],
            'created_at' => now()->toISOString(),
        ],
    ]);

    $measurement = AnthropometricMeasurement::findOrFail($response->json('data.id'));
    expect($measurement->resident_id)->toBe($this->resident->id)
        ->and($measurement->recorded_by)->toBe($this->user->id)
        ->and($measurement->bmi)->toBe('26.1');

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->modelClass === AnthropometricMeasurement::class
        && $event->modelId === (string) $measurement->id
        && $event->residentId === (string) $this->resident->id
        && $event->userId === (string) $this->user->id
        && $event->action === 'create');
});

it('validates measurement data', function (string $key, mixed $value) {
    $this->actingAs($this->user)
        ->postJson($this->url, array_replace($this->body, [$key => $value]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($key);

    $this->assertDatabaseCount('anthropometric_measurements', 0);
})->with([
    'weight below minimum' => ['weight_kg', 19.9],
    'weight above maximum' => ['weight_kg', 250.1],
    'height below minimum' => ['height_cm', 99.9],
    'height above maximum' => ['height_cm', 220.1],
    'weight precision' => ['weight_kg', 75.01],
    'height precision' => ['height_cm', 170.01],
    'invalid date' => ['measured_at', '2026-02-30'],
    'invalid estimate' => ['is_estimated', 'yes'],
    'long notes' => ['notes', str_repeat('a', 256)],
]);

it('uses the system timezone for local measurement times and allows five minutes of clock skew', function () {
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Manaus']);
    $now = now('America/Manaus');

    $this->actingAs($this->user)->postJson($this->url, array_replace($this->body, [
        'measured_at' => $now->copy()->addMinutes(5)->format('Y-m-d\TH:i:s'),
    ]))->assertCreated()
        ->assertJsonPath('data.measured_at', now()->addMinutes(5)->toISOString())
        ->assertJsonPath('data.is_estimated', false);

    $this->postJson($this->url, array_replace($this->body, [
        'measured_at' => $now->copy()->addMinutes(5)->addSecond()->toIso8601String(),
    ]))->assertUnprocessable()->assertJsonValidationErrors('measured_at');

    $this->assertDatabaseCount('anthropometric_measurements', 1);
});

it('orders the history and latest pair by measurement time and id while excluding invalid entries', function () {
    $this->actingAs($this->user);
    $record = fn ($time, $weight) => $this->postJson($this->url, array_replace($this->body, [
        'measured_at' => $time->toISOString(),
        'weight_kg' => $weight,
    ]))->assertCreated()->json('data.id');

    $time = now()->subDays(2);
    $previous = $record($time, 80);
    $current = $record($time, 77.5);
    $backdated = $record(now()->subDays(3), 85);
    $invalid = $record(now()->subDay(), 76);
    DB::table('anthropometric_measurements')->where('id', $invalid)->update([
        'status' => AnthropometricStatus::EnteredInError->value,
        'invalidated_at' => now(),
        'invalidated_by' => $this->user->id,
        'invalidation_reason' => 'Wrong measurement',
    ]);

    expect($this->resident->latestAnthropometricMeasurement->id)->toBe($current);
    expect(Resident::with('latestAnthropometricMeasurement')->findOrFail($this->resident->id)
        ->latestAnthropometricMeasurement->id)->toBe($current);

    $this->getJson("{$this->url}/latest")->assertOk()
        ->assertJsonPath('data.current.id', $current)
        ->assertJsonPath('data.previous.id', $previous)
        ->assertJsonPath('data.change.weight_kg', -2.5)
        ->assertJsonPath('data.change.percent', -3.1)
        ->assertJsonPath('meta.timezone', config('app.on_call_timezone'));

    $this->getJson($this->url)->assertOk()
        ->assertJsonPath('data.0.id', $current)
        ->assertJsonPath('data.1.id', $previous)
        ->assertJsonPath('data.2.id', $backdated)
        ->assertJsonCount(3, 'data')
        ->assertJsonPath('meta.timezone', config('app.on_call_timezone'));
});

it('returns timezone metadata on empty reads and audits both read endpoints', function () {
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Manaus']);
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->user)->getJson($this->url)->assertOk()
        ->assertJsonCount(0, 'data')
        ->assertJsonPath('meta.per_page', 15)
        ->assertJsonPath('meta.timezone', 'America/Manaus');

    $this->getJson("{$this->url}/latest")->assertOk()->assertExactJson([
        'data' => null,
        'meta' => ['timezone' => 'America/Manaus'],
    ]);

    Event::assertDispatchedTimes(RecordAccessed::class, 2);
    expect(Event::dispatched(RecordAccessed::class)->every(fn ($args) => $args[0]->modelClass === AnthropometricMeasurement::class
        && $args[0]->modelId === null
        && $args[0]->residentId === (string) $this->resident->id
        && $args[0]->userId === (string) $this->user->id
        && $args[0]->action === 'view'))->toBeTrue();
});

it('filters calendar days in the system timezone with an exclusive next-day boundary', function () {
    $this->travelTo(now()->setDate(2026, 11, 24));
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);

    $this->actingAs($this->user);
    $ids = [];
    foreach (['2026-11-01T02:59:59Z', '2026-11-01T03:00:00Z', '2026-11-02T02:59:59Z', '2026-11-02T03:00:00Z'] as $time) {
        $ids[] = $this->postJson($this->url, array_replace($this->body, ['measured_at' => $time]))
            ->assertCreated()->json('data.id');
    }

    $this->getJson("{$this->url}?from=2026-11-01&to=2026-11-01")
        ->assertOk()->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $ids[2])
        ->assertJsonPath('data.1.id', $ids[1]);

    $this->getJson("{$this->url}?to=2026-11-01")->assertOk()->assertJsonCount(3, 'data');
    $this->getJson("{$this->url}?from=2026-11-01")->assertOk()->assertJsonCount(3, 'data');
    $this->getJson("{$this->url}?from=2026-11-02&to=2026-11-01")->assertUnprocessable()->assertJsonValidationErrors('to');
    $this->getJson("{$this->url}?from=01/11/2026")->assertUnprocessable()->assertJsonValidationErrors('from');
});

it('paginates fifteen records and keeps the author after soft deletion', function () {
    for ($index = 0; $index < 16; $index++) {
        $this->resident->anthropometricMeasurements()->create([
            'recorded_by' => $this->user->id,
            'measured_at' => now(),
            'weight_kg' => 75,
            'height_cm' => 170,
            'bmi' => 26,
        ]);
    }

    $this->user->delete();
    $reader = User::factory()->withRole('caregiver')->create(['facility_id' => $this->resident->facility_id]);
    $this->actingAs($reader)->getJson($this->url)
        ->assertOk()->assertJsonCount(15, 'data')->assertJsonPath('meta.total', 16)
        ->assertJsonPath('data.0.recorded_by', ['id' => $this->user->id, 'name' => $this->user->name]);
    $this->getJson("{$this->url}?page=2")->assertOk()->assertJsonCount(1, 'data');
});

it('rejects unauthenticated access', function () {
    $this->getJson($this->url)->assertUnauthorized();
    $this->getJson("{$this->url}/latest")->assertUnauthorized();
    $this->postJson($this->url, $this->body)->assertUnauthorized();
});

it('allows authorized roles to create and read a measurement', function (string $role) {
    $user = User::factory()->create(['facility_id' => $this->resident->facility_id]);
    $user->assignRole(UserRole::rolesToAssign($role));

    $this->actingAs($user)->postJson($this->url, $this->body)->assertCreated();
    $this->getJson($this->url)->assertOk();
    $this->getJson("{$this->url}/latest")->assertOk()
        ->assertJsonPath('data.previous', null)
        ->assertJsonPath('data.change', null);
})->with(['admin', 'nurse', 'head_nurse', 'caregiver']);

it('denies access to disallowed roles and users without a facility', function (string $role, bool $hasFacility = true) {
    $user = User::factory()->withRole($role)->create([
        'facility_id' => $hasFacility ? $this->resident->facility_id : null,
    ]);

    $this->actingAs($user)->getJson($this->url)->assertForbidden();
    $this->getJson("{$this->url}/latest")->assertForbidden();
    $this->postJson($this->url, $this->body)->assertForbidden();
})->with(['nutritionist', 'kitchen', 'familiar', 'doctor', 'no facility' => ['admin', false]]);

it('hides other facilities on all endpoints', function (string $role) {
    $user = User::factory()->withRole($role)->create(['facility_id' => Facility::factory()]);
    Event::fake([RecordAccessed::class, RecordModified::class]);

    $this->actingAs($user)->getJson($this->url)->assertNotFound();
    $this->getJson("{$this->url}/latest")->assertNotFound();
    $this->postJson($this->url, [])->assertNotFound();

    Event::assertNotDispatched(RecordAccessed::class);
    Event::assertNotDispatched(RecordModified::class);
})->with(['admin', 'nurse', 'caregiver']);
