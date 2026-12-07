<?php

use App\Models\Facility;
use App\Models\StaffShift;
use App\Models\User;
use App\Services\StaffShiftService;
use App\Support\StaffShiftOverlap;
use Database\Seeders\PermissionSeeder;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function shiftPayload(User $employee, array $overrides = []): array
{
    return [
        'user_id' => $employee->id,
        'day_of_week' => 1,
        'start_time' => '07:00',
        'end_time' => '15:00',
        'block_type' => 'work',
        'notes' => 'Wing B',
        ...$overrides,
    ];
}

function weeklyBlock(array $overrides = []): array
{
    return [
        'day_of_week' => 1,
        'start_time' => '07:00',
        'end_time' => '15:00',
        ...$overrides,
    ];
}

// ---------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------

it('blocks staff shift endpoints for guests', function () {
    $this->getJson('/api/staff-shifts')->assertStatus(401);
    $this->postJson('/api/staff-shifts', [])->assertStatus(401);
    $this->putJson('/api/users/1/weekly-schedule', ['blocks' => []])->assertStatus(401);
});

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

it('creates a shift block for an employee of the same facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee));

    $response->assertStatus(201)
        ->assertJsonPath('data.user_id', $employee->id)
        ->assertJsonPath('data.facility_id', $admin->facility_id)
        ->assertJsonPath('data.day_of_week', 1)
        ->assertJsonPath('data.start_time', '07:00')
        ->assertJsonPath('data.end_time', '15:00')
        ->assertJsonPath('data.block_type', 'work')
        ->assertJsonPath('data.is_active', true)
        ->assertJsonPath('data.notes', 'Wing B');

    $this->assertDatabaseHas('staff_shifts', [
        'user_id' => $employee->id,
        'facility_id' => $admin->facility_id,
        'start_time' => '07:00:00',
    ]);
});

it('defaults block_type to work and is_active to true', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $employee = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);

    $payload = shiftPayload($employee);
    unset($payload['block_type']);

    $this->actingAs($nurse)->postJson('/api/staff-shifts', $payload)
        ->assertStatus(201)
        ->assertJsonPath('data.block_type', 'work')
        ->assertJsonPath('data.is_active', true);
});

it('lists the shifts of the facility ordered by user, day and time', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facilityId = $admin->facility_id;
    $employee = User::factory()->create(['facility_id' => $facilityId]);

    StaffShift::factory()->create(['facility_id' => $facilityId, 'user_id' => $employee->id, 'day_of_week' => 3]);
    StaffShift::factory()->create(['facility_id' => $facilityId, 'user_id' => $employee->id, 'day_of_week' => 1]);

    $response = $this->actingAs($admin)->getJson('/api/staff-shifts');

    $response->assertOk()->assertJsonCount(2, 'data');
    expect(collect($response->json('data'))->pluck('day_of_week')->all())->toBe([1, 3]);
});

it('filters the list by user, day, active flag and role', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facilityId = $admin->facility_id;
    $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $facilityId]);
    $cook = User::factory()->withRole('kitchen')->create(['facility_id' => $facilityId]);

    StaffShift::factory()->create(['facility_id' => $facilityId, 'user_id' => $caregiver->id, 'day_of_week' => 1]);
    StaffShift::factory()->create(['facility_id' => $facilityId, 'user_id' => $caregiver->id, 'day_of_week' => 2, 'is_active' => false]);
    StaffShift::factory()->create(['facility_id' => $facilityId, 'user_id' => $cook->id, 'day_of_week' => 1]);

    $this->actingAs($admin)->getJson("/api/staff-shifts?user_id={$caregiver->id}")
        ->assertJsonCount(2, 'data');
    $this->actingAs($admin)->getJson('/api/staff-shifts?day_of_week=1')
        ->assertJsonCount(2, 'data');
    $this->actingAs($admin)->getJson('/api/staff-shifts?is_active=0')
        ->assertJsonCount(1, 'data');
    $this->actingAs($admin)->getJson('/api/staff-shifts?role=kitchen')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.user_id', $cook->id);
    $this->actingAs($admin)->getJson('/api/staff-shifts?role=wizard')
        ->assertStatus(422);
});

it('updates a shift block', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $shift = StaffShift::factory()->create(['facility_id' => $nurse->facility_id]);

    $this->actingAs($nurse)->putJson("/api/staff-shifts/{$shift->id}", [
        'end_time' => '16:30',
        'is_active' => false,
        'notes' => 'Covering',
    ])
        ->assertOk()
        ->assertJsonPath('data.end_time', '16:30')
        ->assertJsonPath('data.is_active', false)
        ->assertJsonPath('data.notes', 'Covering');
});

it('does not allow moving a block to another employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $shift = StaffShift::factory()->create(['facility_id' => $admin->facility_id]);
    $other = User::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->putJson("/api/staff-shifts/{$shift->id}", ['user_id' => $other->id])
        ->assertStatus(422)
        ->assertJsonValidationErrors('user_id');
});

it('soft deletes a shift block', function () {
    $admin = User::factory()->withRole('admin')->create();
    $shift = StaffShift::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->deleteJson("/api/staff-shifts/{$shift->id}")->assertOk();

    $this->assertSoftDeleted('staff_shifts', ['id' => $shift->id]);
});

it('validates the shift payload', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->postJson('/api/staff-shifts', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['user_id', 'day_of_week', 'start_time', 'end_time']);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, ['day_of_week' => 7]))
        ->assertJsonValidationErrors('day_of_week');
    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, ['start_time' => '7am']))
        ->assertJsonValidationErrors('start_time');
    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, ['block_type' => 'vacation']))
        ->assertJsonValidationErrors('block_type');
    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, ['end_time' => '07:00']))
        ->assertJsonValidationErrors('end_time');
});

it('accepts overnight shifts that cross midnight', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'start_time' => '19:00',
        'end_time' => '07:00',
    ]))->assertStatus(201);
});

// ---------------------------------------------------------------------------
// Overlaps
// ---------------------------------------------------------------------------

it('rejects a block overlapping another block on the same day', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    StaffShift::factory()->create([
        'facility_id' => $admin->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 1,
        'start_time' => '07:00:00',
        'end_time' => '15:00:00',
    ]);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'start_time' => '14:00',
        'end_time' => '18:00',
    ]))->assertStatus(422)->assertJsonValidationErrors('start_time');

    // Back-to-back blocks are not an overlap.
    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'start_time' => '15:00',
        'end_time' => '18:00',
    ]))->assertStatus(201);

    // Same hours on another day, or for another employee, are fine.
    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, ['day_of_week' => 2]))
        ->assertStatus(201);
    $other = User::factory()->create(['facility_id' => $admin->facility_id]);
    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($other))
        ->assertStatus(201);
});

it('rejects an update that would overlap another block', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $base = ['facility_id' => $admin->facility_id, 'user_id' => $employee->id, 'day_of_week' => 1];

    StaffShift::factory()->create([...$base, 'start_time' => '07:00:00', 'end_time' => '12:00:00']);
    $second = StaffShift::factory()->create([...$base, 'start_time' => '13:00:00', 'end_time' => '17:00:00']);

    $this->actingAs($admin)->putJson("/api/staff-shifts/{$second->id}", ['start_time' => '11:00'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('start_time');

    // Updating a block never conflicts with itself.
    $this->actingAs($admin)->putJson("/api/staff-shifts/{$second->id}", ['end_time' => '18:00'])
        ->assertOk();
});

it('detects overlaps between an overnight block and the following day', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    StaffShift::factory()->create([
        'facility_id' => $admin->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 6, // Saturday 19:00 → Sunday 07:00
        'start_time' => '19:00:00',
        'end_time' => '07:00:00',
    ]);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'day_of_week' => 0,
        'start_time' => '06:00',
        'end_time' => '10:00',
    ]))->assertStatus(422);
});

it('ignores paused blocks and lets a break sit inside a work block', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    StaffShift::factory()->inactive()->create([
        'facility_id' => $admin->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 1,
    ]);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee))
        ->assertStatus(201);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'block_type' => 'break',
        'start_time' => '12:00',
        'end_time' => '13:00',
    ]))->assertStatus(201);

    $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'block_type' => 'break',
        'start_time' => '12:30',
        'end_time' => '13:30',
    ]))->assertStatus(422);
});

it('computes overlaps on a circular week', function () {
    $overnight = ['day_of_week' => 6, 'start_time' => '22:00', 'end_time' => '06:00'];

    expect(StaffShiftOverlap::overlaps($overnight, ['day_of_week' => 0, 'start_time' => '05:00', 'end_time' => '08:00']))->toBeTrue()
        ->and(StaffShiftOverlap::overlaps($overnight, ['day_of_week' => 0, 'start_time' => '06:00', 'end_time' => '08:00']))->toBeFalse()
        ->and(StaffShiftOverlap::overlaps($overnight, ['day_of_week' => 6, 'start_time' => '08:00', 'end_time' => '22:00']))->toBeFalse()
        ->and(StaffShiftOverlap::firstConflict([
            ['day_of_week' => 1, 'start_time' => '07:00', 'end_time' => '15:00'],
            ['day_of_week' => 2, 'start_time' => '07:00', 'end_time' => '15:00'],
            ['day_of_week' => 1, 'start_time' => '14:00', 'end_time' => '16:00'],
        ]))->toBe([0, 2]);
});

// ---------------------------------------------------------------------------
// Weekly sync
// ---------------------------------------------------------------------------

it('syncs a whole weekly grid at once', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $employee = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);

    $kept = StaffShift::factory()->create([
        'facility_id' => $nurse->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 1,
        'start_time' => '07:00:00',
        'end_time' => '15:00:00',
    ]);
    $removed = StaffShift::factory()->create([
        'facility_id' => $nurse->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 2,
    ]);

    $response = $this->actingAs($nurse)->putJson("/api/users/{$employee->id}/weekly-schedule", [
        'blocks' => [
            weeklyBlock(['id' => $kept->id, 'end_time' => '16:00']),
            weeklyBlock(['day_of_week' => 3]),
            weeklyBlock(['day_of_week' => 3, 'block_type' => 'break', 'start_time' => '12:00', 'end_time' => '13:00']),
        ],
    ]);

    $response->assertOk()->assertJsonCount(3, 'data');
    expect($kept->refresh()->end_time)->toBe('16:00:00');
    $this->assertSoftDeleted('staff_shifts', ['id' => $removed->id]);
    expect(StaffShift::where('user_id', $employee->id)->count())->toBe(3);
});

it('clears the week when syncing an empty grid', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    StaffShift::factory()->count(2)->create([
        'facility_id' => $admin->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 1,
        'start_time' => '07:00:00',
        'end_time' => '08:00:00',
    ]);

    $this->actingAs($admin)->putJson("/api/users/{$employee->id}/weekly-schedule", ['blocks' => []])
        ->assertOk()
        ->assertJsonCount(0, 'data');

    expect(StaffShift::where('user_id', $employee->id)->count())->toBe(0);
});

it('rolls back the whole sync when the grid has overlapping blocks', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $existing = StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $employee->id]);

    $this->actingAs($admin)->putJson("/api/users/{$employee->id}/weekly-schedule", [
        'blocks' => [
            weeklyBlock(),
            weeklyBlock(['start_time' => '14:00', 'end_time' => '18:00']),
        ],
    ])->assertStatus(422)->assertJsonValidationErrors('blocks.1.start_time');

    // Nothing changed: the previous grid is intact.
    expect(StaffShift::where('user_id', $employee->id)->pluck('id')->all())->toBe([$existing->id]);
});

it('rejects syncing with a block id that belongs to another employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $foreign = StaffShift::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->putJson("/api/users/{$employee->id}/weekly-schedule", [
        'blocks' => [weeklyBlock(['id' => $foreign->id])],
    ])->assertStatus(422)->assertJsonValidationErrors('blocks.0.id');
});

it('requires the blocks array when syncing', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->putJson("/api/users/{$employee->id}/weekly-schedule", [])
        ->assertStatus(422)
        ->assertJsonValidationErrors('blocks');
});

// ---------------------------------------------------------------------------
// Permission matrix
// ---------------------------------------------------------------------------

it('lets only admin and nurse write schedules', function (string $role, int $status) {
    $actor = User::factory()->withRole($role)->create();
    $employee = User::factory()->create(['facility_id' => $actor->facility_id]);
    $shift = StaffShift::factory()->create([
        'facility_id' => $actor->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => 0,
    ]);

    $this->actingAs($actor)->postJson('/api/staff-shifts', shiftPayload($employee, ['day_of_week' => 4]))
        ->assertStatus($status === 200 ? 201 : $status);
    $this->actingAs($actor)->putJson("/api/staff-shifts/{$shift->id}", ['notes' => 'x'])
        ->assertStatus($status);
    $this->actingAs($actor)->deleteJson("/api/staff-shifts/{$shift->id}")
        ->assertStatus($status);
    // Syncing an empty grid would delete everything, so it goes last.
    $this->actingAs($actor)->putJson("/api/users/{$employee->id}/weekly-schedule", ['blocks' => []])
        ->assertStatus($status);
})->with([
    'admin' => ['admin', 200],
    'nurse' => ['nurse', 200],
    'caregiver' => ['caregiver', 403],
    'nutritionist' => ['nutritionist', 403],
    'kitchen' => ['kitchen', 403],
    'familiar' => ['familiar', 403],
]);

it('shows non-manager staff only their own schedule', function (string $role) {
    $actor = User::factory()->withRole($role)->create();
    $colleague = User::factory()->create(['facility_id' => $actor->facility_id]);

    $mine = StaffShift::factory()->create(['facility_id' => $actor->facility_id, 'user_id' => $actor->id]);
    StaffShift::factory()->create(['facility_id' => $actor->facility_id, 'user_id' => $colleague->id]);

    $this->actingAs($actor)->getJson('/api/staff-shifts')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $mine->id);

    // Asking for a colleague's schedule yields nothing.
    $this->actingAs($actor)->getJson("/api/staff-shifts?user_id={$colleague->id}")
        ->assertOk()
        ->assertJsonCount(0, 'data');
})->with(['caregiver', 'nutritionist', 'kitchen']);

it('nurse sees the whole facility schedule', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    StaffShift::factory()->count(2)->create(['facility_id' => $nurse->facility_id]);

    $this->actingAs($nurse)->getJson('/api/staff-shifts')->assertJsonCount(2, 'data');
});

it('denies familiar any access to schedules', function () {
    $familiar = User::factory()->withRole('familiar')->create();

    $this->actingAs($familiar)->getJson('/api/staff-shifts')->assertStatus(403);
});

// ---------------------------------------------------------------------------
// Facility isolation
// ---------------------------------------------------------------------------

it('never exposes or touches schedules of another facility', function (string $role) {
    $actor = User::factory()->withRole($role)->create();
    $otherFacility = Facility::factory()->create();
    $foreignEmployee = User::factory()->create(['facility_id' => $otherFacility->id]);
    $foreignShift = StaffShift::factory()->create([
        'facility_id' => $otherFacility->id,
        'user_id' => $foreignEmployee->id,
    ]);

    // Not listed.
    $this->actingAs($actor)->getJson('/api/staff-shifts')->assertJsonCount(0, 'data');
    $this->actingAs($actor)->getJson("/api/staff-shifts?user_id={$foreignEmployee->id}")
        ->assertJsonCount(0, 'data');

    // Cannot schedule a user from another facility.
    $this->actingAs($actor)->postJson('/api/staff-shifts', shiftPayload($foreignEmployee))
        ->assertStatus(422)
        ->assertJsonValidationErrors('user_id');

    // Cannot change, delete or sync them.
    $this->actingAs($actor)->putJson("/api/staff-shifts/{$foreignShift->id}", ['notes' => 'hacked'])
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($actor)->deleteJson("/api/staff-shifts/{$foreignShift->id}")
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($actor)->putJson("/api/users/{$foreignEmployee->id}/weekly-schedule", ['blocks' => []])
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');

    $foreignShift->refresh();
    expect($foreignShift->notes)->not->toBe('hacked')
        ->and($foreignShift->trashed())->toBeFalse();
})->with(['admin', 'nurse']);

// ---------------------------------------------------------------------------
// facility_id is never taken from the payload
// ---------------------------------------------------------------------------

it('ignores facility_id sent in the payload', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->postJson('/api/staff-shifts', shiftPayload($employee, [
        'facility_id' => $otherFacility->id,
    ]));

    $response->assertStatus(201)->assertJsonPath('data.facility_id', $admin->facility_id);

    $shift = StaffShift::findOrFail($response->json('data.id'));
    $this->actingAs($admin)->putJson("/api/staff-shifts/{$shift->id}", ['facility_id' => $otherFacility->id, 'notes' => 'ok'])
        ->assertOk();
    expect($shift->refresh()->facility_id)->toBe($admin->facility_id);

    $this->actingAs($admin)->putJson("/api/users/{$employee->id}/weekly-schedule", [
        'blocks' => [weeklyBlock(['facility_id' => $otherFacility->id])],
    ])->assertOk();
    expect(StaffShift::where('user_id', $employee->id)->pluck('facility_id')->unique()->all())
        ->toBe([$admin->facility_id]);
});

it('rejects unauthorized users before validating the payload', function () {
    $caregiver = User::factory()->withRole('caregiver')->create();

    // An invalid payload still yields 403, not 422: nothing about the
    // schedule is revealed to users who cannot manage it.
    $this->actingAs($caregiver)->postJson('/api/staff-shifts', [])->assertStatus(403);
});

// ---------------------------------------------------------------------------
// Overlap enforcement lives in the service (under a per-employee lock), so it
// holds even when the FormRequest validation has already passed — which is
// exactly what happens to the loser of two concurrent requests.
// ---------------------------------------------------------------------------

it('enforces the overlap rule in the service, not only in validation', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $service = app(StaffShiftService::class);
    $block = ['user_id' => $employee->id, 'day_of_week' => 1, 'start_time' => '07:00', 'end_time' => '15:00'];

    $service->create($admin, $block);

    // A second request that validated against the same (empty) grid.
    expect(fn () => $service->create($admin, [...$block, 'start_time' => '14:00', 'end_time' => '18:00']))
        ->toThrow(ValidationException::class);

    expect(StaffShift::where('user_id', $employee->id)->count())->toBe(1);
});

it('enforces the overlap rule in the service on update', function () {
    $admin = User::factory()->withRole('admin')->create();
    $base = ['facility_id' => $admin->facility_id, 'user_id' => User::factory()->create(['facility_id' => $admin->facility_id])->id, 'day_of_week' => 1];
    StaffShift::factory()->create([...$base, 'start_time' => '07:00:00', 'end_time' => '12:00:00']);
    $second = StaffShift::factory()->create([...$base, 'start_time' => '13:00:00', 'end_time' => '17:00:00']);

    expect(fn () => app(StaffShiftService::class)->update($second, ['start_time' => '11:00']))
        ->toThrow(ValidationException::class);

    expect($second->refresh()->start_time)->toBe('13:00:00');
});

it('enforces the overlap rule in the service on weekly sync', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $existing = StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $employee->id]);

    expect(fn () => app(StaffShiftService::class)->syncWeekly($employee, [
        weeklyBlock(),
        weeklyBlock(['start_time' => '14:00', 'end_time' => '18:00']),
    ]))->toThrow(ValidationException::class);

    expect(StaffShift::where('user_id', $employee->id)->pluck('id')->all())->toBe([$existing->id]);
});
