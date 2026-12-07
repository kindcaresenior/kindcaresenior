<?php

use App\Enums\EmergencyContactType;
use App\Enums\UserRole;
use App\Models\EmergencyContact;
use App\Models\OnCallShift;
use App\Models\User;
use App\Services\OnCallShiftService;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

afterEach(function () {
    Carbon::setTestNow();
});

function onCallUser(string $role, ?int $facilityId = null): User
{
    $user = User::factory()->create($facilityId ? ['facility_id' => $facilityId] : []);
    $user->assignRole(UserRole::rolesToAssign($role));

    return $user;
}

function onCallDoctor(int $facilityId, array $attributes = []): EmergencyContact
{
    return EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $facilityId, ...$attributes]);
}

function onCallShift(int $facilityId, string $startsAt, string $endsAt, ?EmergencyContact $doctor = null): OnCallShift
{
    return OnCallShift::factory()->create([
        'facility_id' => $facilityId,
        'emergency_contact_id' => ($doctor ?? onCallDoctor($facilityId))->id,
        'starts_at' => $startsAt,
        'ends_at' => $endsAt,
    ]);
}

function onCallPayload(EmergencyContact $doctor, string $startsAt, string $endsAt, array $overrides = []): array
{
    return [
        'emergency_contact_id' => $doctor->id,
        'starts_at' => $startsAt,
        'ends_at' => $endsAt,
        ...$overrides,
    ];
}

/** São Paulo time (UTC-3) as the UTC instant the application clock uses. */
function setLocalNow(string $localTime): void
{
    Carbon::setTestNow(Carbon::parse($localTime, 'America/Sao_Paulo')->utc());
}

// ---------------------------------------------------------------------------
// Authentication and roles
// ---------------------------------------------------------------------------

it('blocks on-call endpoints for guests', function () {
    $this->getJson('/api/on-call-shifts')->assertStatus(401);
    $this->getJson('/api/on-call-shifts/current')->assertStatus(401);
    $this->postJson('/api/on-call-shifts', [])->assertStatus(401);
    $this->postJson('/api/on-call-shifts/bulk', [])->assertStatus(401);
});

it('applies the read access of each role', function (string $role, int $status) {
    $user = onCallUser($role);
    $shift = onCallShift($user->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00');

    $this->actingAs($user)->getJson('/api/on-call-shifts')->assertStatus($status);
    $this->actingAs($user)->getJson('/api/on-call-shifts/current')->assertStatus($status);
    $this->actingAs($user)->getJson("/api/on-call-shifts/{$shift->id}")->assertStatus($status);
})->with([
    ['admin', 200],
    ['head_nurse', 200],
    ['nurse', 200],
    ['caregiver', 200],
    ['doctor', 200],
    ['nutritionist', 403],
    ['kitchen', 403],
    ['familiar', 403],
]);

it('applies the write access of each role', function (string $role, bool $allowed) {
    $user = onCallUser($role);
    $doctor = onCallDoctor($user->facility_id);
    $shift = onCallShift($user->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00', $doctor);

    $this->actingAs($user)
        ->postJson('/api/on-call-shifts', onCallPayload($doctor, '2026-11-22 07:00', '2026-11-22 19:00'))
        ->assertStatus($allowed ? 201 : 403);
    $this->actingAs($user)
        ->postJson('/api/on-call-shifts/bulk', [
            'shifts' => [onCallPayload($doctor, '2026-11-23 07:00', '2026-11-23 19:00')],
        ])
        ->assertStatus($allowed ? 201 : 403);
    $this->actingAs($user)
        ->patchJson("/api/on-call-shifts/{$shift->id}", ['ends_at' => '2026-11-21 18:00'])
        ->assertStatus($allowed ? 200 : 403);
    $this->actingAs($user)->deleteJson("/api/on-call-shifts/{$shift->id}")
        ->assertStatus($allowed ? 200 : 403);
})->with([
    ['admin', true],
    ['head_nurse', true],
    ['nurse', false],
    ['caregiver', false],
    ['doctor', false],
    ['nutritionist', false],
    ['kitchen', false],
    ['familiar', false],
]);

// ---------------------------------------------------------------------------
// CRUD and filters
// ---------------------------------------------------------------------------

it('creates a period with the doctor data, ignoring the payload facility', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id, ['name' => 'Dr. Camila']);
    $doctorUser = onCallUser('doctor', $admin->facility_id);
    $other = onCallUser('admin');

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload($doctor, '2026-11-15 07:00', '2026-11-20 07:00', [
            'facility_id' => $other->facility_id,
            'user_id' => $doctorUser->id,
        ]))
        ->assertCreated()
        ->assertJsonPath('data.facility_id', $admin->facility_id)
        ->assertJsonPath('data.user_id', $doctorUser->id)
        ->assertJsonPath('data.contact_name', 'Dr. Camila')
        ->assertJsonPath('data.crm', '142.890/SP')
        ->assertJsonPath('data.specialty', 'Geriatrics')
        ->assertJsonPath('data.phone', '11987654321')
        ->assertJsonPath('data.whatsapp', '11987654321')
        ->assertJsonPath('data.starts_at', '2026-11-15 07:00')
        ->assertJsonPath('data.ends_at', '2026-11-20 07:00')
        ->assertJsonMissingPath('data.deleted_at');
});

it('shows, updates and soft deletes a period', function () {
    $admin = onCallUser('admin');
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00');
    $replacement = onCallDoctor($admin->facility_id, ['name' => 'Dr. Roberto']);

    $this->actingAs($admin)->getJson("/api/on-call-shifts/{$shift->id}")
        ->assertOk()
        ->assertJsonPath('data.starts_at', '2026-11-21 07:00');

    $this->actingAs($admin)
        ->patchJson("/api/on-call-shifts/{$shift->id}", [
            'emergency_contact_id' => $replacement->id,
            'ends_at' => '2026-11-21 14:00',
        ])
        ->assertOk()
        ->assertJsonPath('data.contact_name', 'Dr. Roberto')
        ->assertJsonPath('data.starts_at', '2026-11-21 07:00')
        ->assertJsonPath('data.ends_at', '2026-11-21 14:00');

    $this->actingAs($admin)->deleteJson("/api/on-call-shifts/{$shift->id}")
        ->assertOk()
        ->assertJsonPath('message', 'On-call shift deleted.');

    $this->assertSoftDeleted($shift);
    $this->actingAs($admin)->getJson("/api/on-call-shifts/{$shift->id}")
        ->assertNotFound()->assertJsonPath('message', 'Resource not found.');
});

it('lists periods touching the requested days, in order and paginated', function () {
    $nurse = onCallUser('nurse');
    $facilityId = $nurse->facility_id;
    $doctor = onCallDoctor($facilityId);
    $late = onCallShift($facilityId, '2026-11-25 07:00:00', '2026-11-25 19:00:00', $doctor);
    $spanning = onCallShift($facilityId, '2026-11-18 07:00:00', '2026-11-20 07:00:00', $doctor);
    $early = onCallShift($facilityId, '2026-11-10 07:00:00', '2026-11-10 19:00:00', $doctor);

    $ids = fn (string $query = '') => collect(
        $this->actingAs($nurse)->getJson("/api/on-call-shifts{$query}")->assertOk()->json('data')
    )->pluck('id')->all();

    expect($ids())->toBe([$early->id, $spanning->id, $late->id])
        ->and($ids('?from=2026-11-19&to=2026-11-24'))->toBe([$spanning->id])
        ->and($ids('?from=2026-11-20'))->toBe([$spanning->id, $late->id])
        ->and($ids('?to=2026-11-10'))->toBe([$early->id])
        ->and($ids('?per_page=1'))->toBe([$early->id]);

    $this->actingAs($nurse)->getJson('/api/on-call-shifts?per_page=51')->assertUnprocessable();
});

// ---------------------------------------------------------------------------
// Facility isolation
// ---------------------------------------------------------------------------

it('never exposes or changes periods of another facility', function (string $role) {
    setLocalNow('2026-11-21 10:00');
    $user = onCallUser($role);
    $foreignOwner = onCallUser('admin');
    $foreign = onCallShift($foreignOwner->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00');

    expect($this->actingAs($user)->getJson('/api/on-call-shifts')->assertOk()->json('data'))->toBe([]);

    $this->actingAs($user)->getJson('/api/on-call-shifts/current')->assertOk()->assertJsonPath('data', null);
    $this->actingAs($user)->getJson("/api/on-call-shifts/{$foreign->id}")
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($user)->patchJson("/api/on-call-shifts/{$foreign->id}", ['ends_at' => '2026-11-21 18:00'])
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($user)->deleteJson("/api/on-call-shifts/{$foreign->id}")
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');

    expect($foreign->refresh()->trashed())->toBeFalse();
})->with(['admin', 'head_nurse']);

it('does not treat a period of another facility as an overlap', function () {
    $admin = onCallUser('admin');
    $other = onCallUser('admin');
    onCallShift($other->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00');

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload(onCallDoctor($admin->facility_id), '2026-11-21 07:00', '2026-11-21 19:00'))
        ->assertCreated();
});

it('rejects a doctor or user of another facility', function () {
    $admin = onCallUser('admin');
    $other = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload(onCallDoctor($other->facility_id), '2026-11-21 07:00', '2026-11-21 19:00'))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('emergency_contact_id');

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 19:00', ['user_id' => $other->id]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('user_id');
});

it('only accepts active on-call doctors', function () {
    $admin = onCallUser('admin');
    $ambulance = EmergencyContact::factory()->create(['facility_id' => $admin->facility_id]);
    $deleted = onCallDoctor($admin->facility_id);
    $deleted->delete();

    foreach ([$ambulance, $deleted] as $contact) {
        $this->actingAs($admin)
            ->postJson('/api/on-call-shifts', onCallPayload($contact, '2026-11-21 07:00', '2026-11-21 19:00'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('emergency_contact_id');
    }
});

// ---------------------------------------------------------------------------
// Period rules
// ---------------------------------------------------------------------------

it('accepts up to exactly seven days', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload($doctor, '2026-11-15 07:00', '2026-11-22 07:00'))
        ->assertCreated();
});

it('rejects invalid periods', function (string $startsAt, string $endsAt) {
    $admin = onCallUser('admin');

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload(onCallDoctor($admin->facility_id), $startsAt, $endsAt))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('ends_at');
})->with([
    'over seven days' => ['2026-11-15 07:00', '2026-11-22 07:01'],
    'same instant' => ['2026-11-15 07:00', '2026-11-15 07:00'],
    'end before start' => ['2026-11-15 07:00', '2026-11-15 06:59'],
]);

it('checks the resulting period when updating one field', function () {
    $admin = onCallUser('admin');
    $shift = onCallShift($admin->facility_id, '2026-11-15 07:00:00', '2026-11-16 07:00:00');

    $this->actingAs($admin)->patchJson("/api/on-call-shifts/{$shift->id}", ['ends_at' => '2026-11-15 06:00'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('ends_at');
    $this->actingAs($admin)->patchJson("/api/on-call-shifts/{$shift->id}", ['ends_at' => '2026-11-23 07:00'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('ends_at');
    $this->actingAs($admin)->patchJson("/api/on-call-shifts/{$shift->id}", ['starts_at' => '2026-11-15 08:00'])
        ->assertOk();
});

it('rejects overlapping periods', function (string $startsAt, string $endsAt) {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00', $doctor);

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload($doctor, $startsAt, $endsAt))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('starts_at');
})->with([
    'same period' => ['2026-11-21 07:00', '2026-11-21 13:00'],
    'overlaps the end' => ['2026-11-21 12:59', '2026-11-21 19:00'],
    'overlaps the start' => ['2026-11-21 06:00', '2026-11-21 07:01'],
    'inside' => ['2026-11-21 08:00', '2026-11-21 09:00'],
    'around' => ['2026-11-20 07:00', '2026-11-22 07:00'],
]);

it('accepts two doctors in touching periods on the same day', function () {
    $admin = onCallUser('admin');
    onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00');

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload(onCallDoctor($admin->facility_id), '2026-11-21 13:00', '2026-11-21 19:00'))
        ->assertCreated();
});

it('ignores deleted periods and the period itself when checking overlaps', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00', $doctor)->delete();
    $shift = onCallShift($admin->facility_id, '2026-11-22 07:00:00', '2026-11-22 13:00:00', $doctor);

    $this->actingAs($admin)
        ->postJson('/api/on-call-shifts', onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 13:00'))
        ->assertCreated();
    $this->actingAs($admin)->patchJson("/api/on-call-shifts/{$shift->id}", ['ends_at' => '2026-11-22 14:00'])
        ->assertOk();
});

it('rejects an update that overlaps another period', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    onCallShift($admin->facility_id, '2026-11-21 13:00:00', '2026-11-21 19:00:00', $doctor);
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00', $doctor);

    $this->actingAs($admin)->patchJson("/api/on-call-shifts/{$shift->id}", ['ends_at' => '2026-11-21 13:01'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('starts_at');
});

// ---------------------------------------------------------------------------
// On-call list
// ---------------------------------------------------------------------------

it('creates a whole on-call list', function () {
    $headNurse = onCallUser('head_nurse');
    $first = onCallDoctor($headNurse->facility_id, ['name' => 'Doctor A']);
    $second = onCallDoctor($headNurse->facility_id, ['name' => 'Doctor B']);

    $response = $this->actingAs($headNurse)->postJson('/api/on-call-shifts/bulk', [
        'shifts' => [
            onCallPayload($first, '2026-11-15 07:00', '2026-11-20 07:00'),
            onCallPayload($second, '2026-11-20 07:00', '2026-11-25 07:00'),
        ],
    ])->assertCreated();

    expect(collect($response->json('data'))->pluck('contact_name')->all())->toBe(['Doctor A', 'Doctor B'])
        ->and(OnCallShift::where('facility_id', $headNurse->facility_id)->count())->toBe(2);
});

it('saves nothing when two items of the list overlap', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);

    $this->actingAs($admin)->postJson('/api/on-call-shifts/bulk', [
        'shifts' => [
            onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 13:00'),
            onCallPayload($doctor, '2026-11-21 12:00', '2026-11-21 19:00'),
        ],
    ])->assertUnprocessable()->assertJsonValidationErrors('shifts.1.starts_at');

    expect(OnCallShift::count())->toBe(0);
});

it('saves nothing when an item overlaps a stored period', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    onCallShift($admin->facility_id, '2026-11-22 07:00:00', '2026-11-22 19:00:00', $doctor);

    $this->actingAs($admin)->postJson('/api/on-call-shifts/bulk', [
        'shifts' => [
            onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 19:00'),
            onCallPayload($doctor, '2026-11-22 08:00', '2026-11-22 09:00'),
        ],
    ])->assertUnprocessable()->assertJsonValidationErrors('shifts.1.starts_at');

    expect(OnCallShift::count())->toBe(1);
});

it('validates each item and the size of the list', function () {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);

    $this->actingAs($admin)->postJson('/api/on-call-shifts/bulk', ['shifts' => []])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('shifts');

    $this->actingAs($admin)->postJson('/api/on-call-shifts/bulk', [
        'shifts' => array_fill(0, 32, onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 08:00')),
    ])->assertUnprocessable()->assertJsonValidationErrors('shifts');

    $this->actingAs($admin)->postJson('/api/on-call-shifts/bulk', [
        'shifts' => [onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 06:00')],
    ])->assertUnprocessable()->assertJsonValidationErrors('shifts.0.ends_at');
});

// ---------------------------------------------------------------------------
// Concurrent changes: state that moved after the request was validated
// ---------------------------------------------------------------------------

it('does not create a period for a doctor removed after validation', function (string $change) {
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    $change === 'deleted' ? $doctor->delete() : $doctor->update(['type' => EmergencyContactType::Hospital]);

    expect(fn () => app(OnCallShiftService::class)->create(
        $admin,
        onCallPayload($doctor, '2026-11-21 07:00', '2026-11-21 19:00')
    ))->toThrow(ValidationException::class);

    expect(OnCallShift::count())->toBe(0);
})->with(['deleted', 'type changed']);

it('saves no item of a list when a doctor was removed after validation', function () {
    $admin = onCallUser('admin');
    $active = onCallDoctor($admin->facility_id);
    $removed = onCallDoctor($admin->facility_id);
    $removed->delete();

    try {
        app(OnCallShiftService::class)->createMany($admin, [
            onCallPayload($active, '2026-11-21 07:00', '2026-11-21 13:00'),
            onCallPayload($removed, '2026-11-21 13:00', '2026-11-21 19:00'),
        ]);
        $this->fail('The list should have been rejected.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey('shifts.1.emergency_contact_id');
    }

    expect(OnCallShift::count())->toBe(0);
});

it('does not move a period to a doctor removed after validation', function () {
    $admin = onCallUser('admin');
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00');
    $removed = onCallDoctor($admin->facility_id);
    $removed->delete();

    expect(fn () => app(OnCallShiftService::class)->update($shift, ['emergency_contact_id' => $removed->id]))
        ->toThrow(ValidationException::class);
});

it('does not keep an upcoming period on a removed doctor when updating it', function () {
    Carbon::setTestNow('2026-11-20 12:00:00');
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00', $doctor);
    $doctor->delete();

    expect(fn () => app(OnCallShiftService::class)->update($shift, ['ends_at' => '2026-11-21 18:00']))
        ->toThrow(ValidationException::class);
});

it('still allows correcting a finished period of a removed doctor', function () {
    Carbon::setTestNow('2026-11-25 12:00:00');
    $admin = onCallUser('admin');
    $doctor = onCallDoctor($admin->facility_id);
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00', $doctor);
    $doctor->delete();

    $updated = app(OnCallShiftService::class)->update($shift, ['ends_at' => '2026-11-21 18:00']);

    expect($updated->ends_at->format('Y-m-d H:i'))->toBe('2026-11-21 18:00');
});

it('keeps a time changed by another update after the model was loaded', function () {
    $admin = onCallUser('admin');
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00');
    $stale = OnCallShift::findOrFail($shift->id);

    app(OnCallShiftService::class)->update($shift, ['starts_at' => '2026-11-21 08:00']);
    $updated = app(OnCallShiftService::class)->update($stale, ['ends_at' => '2026-11-21 14:00']);

    expect($updated->starts_at->format('Y-m-d H:i'))->toBe('2026-11-21 08:00')
        ->and($updated->ends_at->format('Y-m-d H:i'))->toBe('2026-11-21 14:00');
});

it('checks limits against the latest stored period', function () {
    $admin = onCallUser('admin');
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00');
    $stale = OnCallShift::findOrFail($shift->id);

    app(OnCallShiftService::class)->update($shift, ['starts_at' => '2026-11-21 12:00']);

    expect(fn () => app(OnCallShiftService::class)->update($stale, ['ends_at' => '2026-11-21 11:00']))
        ->toThrow(ValidationException::class);
});

it('does not revive a period deleted after it was loaded', function () {
    $admin = onCallUser('admin');
    $shift = onCallShift($admin->facility_id, '2026-11-21 07:00:00', '2026-11-21 13:00:00');
    $stale = OnCallShift::findOrFail($shift->id);
    $shift->delete();

    expect(fn () => app(OnCallShiftService::class)->update($stale, ['ends_at' => '2026-11-21 14:00']))
        ->toThrow(ModelNotFoundException::class);

    $this->assertSoftDeleted($shift);
});

// ---------------------------------------------------------------------------
// Current shift
// ---------------------------------------------------------------------------

it('switches doctors at the handover time on the same day', function () {
    $nurse = onCallUser('nurse');
    $facilityId = $nurse->facility_id;
    onCallShift($facilityId, '2026-11-21 07:00:00', '2026-11-21 13:00:00', onCallDoctor($facilityId, ['name' => 'Doctor A']));
    onCallShift($facilityId, '2026-11-21 13:00:00', '2026-11-21 19:00:00', onCallDoctor($facilityId, ['name' => 'Doctor B']));

    $current = function (string $localTime) use ($nurse) {
        setLocalNow($localTime);

        return $this->actingAs($nurse)->getJson('/api/on-call-shifts/current')->assertOk()->json('data.contact_name');
    };

    expect($current('2026-11-21 06:59'))->toBeNull()
        ->and($current('2026-11-21 07:00'))->toBe('Doctor A')
        ->and($current('2026-11-21 12:59'))->toBe('Doctor A')
        ->and($current('2026-11-21 13:00'))->toBe('Doctor B')
        ->and($current('2026-11-21 19:00'))->toBeNull();
});

it('finds a period running for several days with the doctor contact data', function () {
    setLocalNow('2026-11-18 03:00');
    $caregiver = onCallUser('caregiver');
    onCallShift($caregiver->facility_id, '2026-11-15 07:00:00', '2026-11-20 07:00:00');

    $this->actingAs($caregiver)->getJson('/api/on-call-shifts/current')
        ->assertOk()
        ->assertJsonPath('data.phone', '11987654321')
        ->assertJsonPath('data.whatsapp', '11987654321')
        ->assertJsonPath('data.crm', '142.890/SP');
});

it('returns null data when nobody is on call', function () {
    setLocalNow('2026-11-18 10:00');

    $this->actingAs(onCallUser('nurse'))->getJson('/api/on-call-shifts/current')
        ->assertOk()
        ->assertExactJson(['data' => null]);
});

it('ignores deleted periods', function () {
    setLocalNow('2026-11-21 10:00');
    $nurse = onCallUser('nurse');
    onCallShift($nurse->facility_id, '2026-11-21 07:00:00', '2026-11-21 19:00:00')->delete();

    $this->actingAs($nurse)->getJson('/api/on-call-shifts/current')->assertOk()->assertJsonPath('data', null);
});

it('compares the current time in the facility timezone', function () {
    // 01:00 UTC on the 18th is still 22:00 on the 17th in São Paulo.
    Carbon::setTestNow(Carbon::parse('2026-11-18 01:00:00', 'UTC'));
    $nurse = onCallUser('nurse');
    $facilityId = $nurse->facility_id;
    onCallShift($facilityId, '2026-11-17 19:00:00', '2026-11-17 23:00:00', onCallDoctor($facilityId, ['name' => 'Local']));
    onCallShift($facilityId, '2026-11-18 00:00:00', '2026-11-18 02:00:00', onCallDoctor($facilityId, ['name' => 'Utc']));

    $this->actingAs($nurse)->getJson('/api/on-call-shifts/current')
        ->assertOk()
        ->assertJsonPath('data.contact_name', 'Local');
});
