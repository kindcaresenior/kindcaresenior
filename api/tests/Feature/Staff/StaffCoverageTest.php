<?php

use App\Models\Facility;
use App\Models\StaffShift;
use App\Models\User;
use App\Services\StaffCoverageService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function scheduleFor(User $employee, int $day, string $start = '07:00:00', string $end = '15:00:00', array $extra = []): StaffShift
{
    return StaffShift::factory()->create([
        'facility_id' => $employee->facility_id,
        'user_id' => $employee->id,
        'day_of_week' => $day,
        'start_time' => $start,
        'end_time' => $end,
        ...$extra,
    ]);
}

// ---------------------------------------------------------------------------
// Coverage
// ---------------------------------------------------------------------------

it('counts scheduled staff by role and block type for a weekday', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facilityId = $admin->facility_id;

    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => $facilityId]);
    $caregivers = User::factory()->count(3)->withRole('caregiver')->create(['facility_id' => $facilityId]);
    $cook = User::factory()->withRole('kitchen')->create(['facility_id' => $facilityId]);

    scheduleFor($nurse, 1);
    foreach ($caregivers as $caregiver) {
        scheduleFor($caregiver, 1);
    }
    // One caregiver also has a break and an on-call block the same day.
    scheduleFor($caregivers[0], 1, '12:00:00', '13:00:00', ['block_type' => 'break']);
    scheduleFor($caregivers[0], 1, '20:00:00', '23:00:00', ['block_type' => 'on_call']);
    scheduleFor($cook, 1);
    // Other weekday: must not be counted.
    scheduleFor($nurse, 2);

    $coverage = app(StaffCoverageService::class)->getDailyCoverage($facilityId, 1);

    expect($coverage['day_of_week'])->toBe(1)
        ->and($coverage['roles']['caregiver'])->toBe(['work' => 3, 'break' => 1, 'on_call' => 1, 'employees' => 3])
        ->and($coverage['roles']['nurse'])->toBe(['work' => 1, 'break' => 0, 'on_call' => 0, 'employees' => 1])
        ->and($coverage['roles']['kitchen'])->toBe(['work' => 1, 'break' => 0, 'on_call' => 0, 'employees' => 1])
        ->and($coverage['roles'])->not->toHaveKey('nutritionist')
        ->and($coverage['totals'])->toBe(['work' => 5, 'break' => 1, 'on_call' => 1, 'employees' => 5]);
});

it('counts an employee once per role and block type', function () {
    $admin = User::factory()->withRole('admin')->create();
    $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    scheduleFor($caregiver, 3, '06:00:00', '10:00:00');
    scheduleFor($caregiver, 3, '14:00:00', '18:00:00');

    $coverage = app(StaffCoverageService::class)->getDailyCoverage($admin->facility_id, 3);

    expect($coverage['roles']['caregiver'])->toBe(['work' => 1, 'break' => 0, 'on_call' => 0, 'employees' => 1]);
});

it('ignores paused blocks, inactive and deleted employees and other facilities', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facilityId = $admin->facility_id;

    $paused = User::factory()->withRole('nurse')->create(['facility_id' => $facilityId]);
    scheduleFor($paused, 1, extra: ['is_active' => false]);

    $inactive = User::factory()->inactive()->withRole('nurse')->create(['facility_id' => $facilityId]);
    scheduleFor($inactive, 1);

    $deleted = User::factory()->withRole('nurse')->create(['facility_id' => $facilityId]);
    scheduleFor($deleted, 1);
    $deleted->delete();

    $removedBlock = User::factory()->withRole('nurse')->create(['facility_id' => $facilityId]);
    scheduleFor($removedBlock, 1)->delete();

    $foreign = User::factory()->withRole('nurse')->create();
    scheduleFor($foreign, 1);

    $coverage = app(StaffCoverageService::class)->getDailyCoverage($facilityId, 1);

    expect($coverage['roles'])->toBe([])
        ->and($coverage['totals'])->toBe(['work' => 0, 'break' => 0, 'on_call' => 0, 'employees' => 0]);
});

it('exposes the coverage endpoint to admin and nurse only', function (string $role, int $status) {
    $actor = User::factory()->withRole($role)->create();
    $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $actor->facility_id]);
    scheduleFor($caregiver, 2);

    $response = $this->actingAs($actor)->getJson('/api/staff/coverage?day_of_week=2');

    $response->assertStatus($status);

    if ($status === 200) {
        $response->assertJsonPath('data.day_of_week', 2)
            ->assertJsonPath('data.roles.caregiver.work', 1)
            ->assertJsonPath('data.totals.employees', 1);
    }
})->with([
    'admin' => ['admin', 200],
    'nurse' => ['nurse', 200],
    'caregiver' => ['caregiver', 403],
    'nutritionist' => ['nutritionist', 403],
    'kitchen' => ['kitchen', 403],
    'familiar' => ['familiar', 403],
]);

it('defaults the coverage day to today and validates it', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->getJson('/api/staff/coverage')
        ->assertOk()
        ->assertJsonPath('data.day_of_week', now()->dayOfWeek);

    $this->actingAs($admin)->getJson('/api/staff/coverage?day_of_week=7')
        ->assertStatus(422)
        ->assertJsonValidationErrors('day_of_week');
});

it('only reports coverage of the authenticated facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $foreign = User::factory()->withRole('caregiver')->create();
    scheduleFor($foreign, 1);

    $this->actingAs($admin)->getJson('/api/staff/coverage?day_of_week=1')
        ->assertOk()
        ->assertJsonPath('data.totals.employees', 0);
});

it('blocks coverage and copy endpoints for guests', function () {
    $this->getJson('/api/staff/coverage')->assertStatus(401);
    $this->postJson('/api/staff/copy-schedule', [])->assertStatus(401);
});

// ---------------------------------------------------------------------------
// Copy schedule
// ---------------------------------------------------------------------------

it('copies the whole weekly grid to another employee of the facility', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $source = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);

    scheduleFor($source, 1, '07:00:00', '15:00:00', ['notes' => 'Wing B']);
    scheduleFor($source, 1, '12:00:00', '13:00:00', ['block_type' => 'break']);
    scheduleFor($source, 4, '19:00:00', '07:00:00');
    // Pre-existing target blocks are replaced.
    $old = scheduleFor($target, 2);

    $response = $this->actingAs($nurse)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $source->id,
        'target_user_id' => $target->id,
    ]);

    $response->assertOk()->assertJsonCount(3, 'data');

    $copied = StaffShift::where('user_id', $target->id)->orderBy('day_of_week')->orderBy('start_time')->get();
    expect($copied->map(fn ($b) => [$b->day_of_week, $b->start_time, $b->end_time, $b->block_type->value, $b->notes])->all())
        ->toBe([
            [1, '07:00:00', '15:00:00', 'work', 'Wing B'],
            [1, '12:00:00', '13:00:00', 'break', null],
            [4, '19:00:00', '07:00:00', 'work', null],
        ])
        ->and($copied->pluck('facility_id')->unique()->all())->toBe([$nurse->facility_id]);

    $this->assertSoftDeleted('staff_shifts', ['id' => $old->id]);
    // The source is untouched.
    expect(StaffShift::where('user_id', $source->id)->count())->toBe(3);
});

it('copies a single weekday and keeps the target\'s other days', function () {
    $admin = User::factory()->withRole('admin')->create();
    $source = User::factory()->create(['facility_id' => $admin->facility_id]);
    $target = User::factory()->create(['facility_id' => $admin->facility_id]);

    scheduleFor($source, 1, '07:00:00', '15:00:00');
    scheduleFor($source, 2, '07:00:00', '15:00:00');
    $replaced = scheduleFor($target, 1, '08:00:00', '16:00:00');
    $kept = scheduleFor($target, 3);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $source->id,
        'target_user_id' => $target->id,
        'day_of_week' => 1,
    ])->assertOk();

    $this->assertSoftDeleted('staff_shifts', ['id' => $replaced->id]);
    $this->assertNotSoftDeleted('staff_shifts', ['id' => $kept->id]);

    $days = StaffShift::where('user_id', $target->id)->orderBy('day_of_week')->pluck('day_of_week')->all();
    expect($days)->toBe([1, 3]);
    expect(StaffShift::where('user_id', $target->id)->where('day_of_week', 1)->value('start_time'))->toBe('07:00:00');
});

it('rejects a partial copy whose overnight block collides with the target', function () {
    $admin = User::factory()->withRole('admin')->create();
    $source = User::factory()->create(['facility_id' => $admin->facility_id]);
    $target = User::factory()->create(['facility_id' => $admin->facility_id]);

    // Monday 19:00 → Tuesday 07:00 on the source; target works Tuesday 06:00.
    scheduleFor($source, 1, '19:00:00', '07:00:00');
    $existing = scheduleFor($target, 2, '06:00:00', '10:00:00');

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $source->id,
        'target_user_id' => $target->id,
        'day_of_week' => 1,
    ])->assertStatus(422)->assertJsonValidationErrors('day_of_week');

    expect(StaffShift::where('user_id', $target->id)->pluck('id')->all())->toBe([$existing->id]);
});

it('clears the target scope when the source has no blocks', function () {
    $admin = User::factory()->withRole('admin')->create();
    $source = User::factory()->create(['facility_id' => $admin->facility_id]);
    $target = User::factory()->create(['facility_id' => $admin->facility_id]);
    scheduleFor($target, 1);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $source->id,
        'target_user_id' => $target->id,
    ])->assertOk()->assertJsonCount(0, 'data');

    expect(StaffShift::where('user_id', $target->id)->count())->toBe(0);
});

it('validates the copy payload', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['source_user_id', 'target_user_id']);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $employee->id,
        'target_user_id' => $employee->id,
    ])->assertStatus(422)->assertJsonValidationErrors('target_user_id');

    $other = User::factory()->create(['facility_id' => $admin->facility_id]);
    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $employee->id,
        'target_user_id' => $other->id,
        'day_of_week' => 9,
    ])->assertStatus(422)->assertJsonValidationErrors('day_of_week');

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => 999999,
        'target_user_id' => $other->id,
    ])->assertStatus(422)->assertJsonValidationErrors('source_user_id');
});

it('forbids copying schedules across facilities', function (string $role) {
    $actor = User::factory()->withRole($role)->create();
    $mine = User::factory()->create(['facility_id' => $actor->facility_id]);
    $foreign = User::factory()->create(['facility_id' => Facility::factory()]);
    $foreignBlock = scheduleFor($foreign, 1);
    scheduleFor($mine, 2);

    // Foreign source: would leak another facility's schedule.
    $this->actingAs($actor)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $foreign->id,
        'target_user_id' => $mine->id,
    ])->assertStatus(403);

    // Foreign target: would overwrite another facility's schedule.
    $this->actingAs($actor)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $mine->id,
        'target_user_id' => $foreign->id,
    ])->assertStatus(403);

    $this->assertNotSoftDeleted('staff_shifts', ['id' => $foreignBlock->id]);
    expect(StaffShift::where('user_id', $foreign->id)->count())->toBe(1)
        ->and(StaffShift::where('user_id', $mine->id)->count())->toBe(1);
})->with(['admin', 'nurse']);

it('refuses cross-facility copies in the service as well', function () {
    $source = User::factory()->create();
    $target = User::factory()->create();

    expect(fn () => app(StaffCoverageService::class)->copySchedule($source, $target))
        ->toThrow(AuthorizationException::class);
});

it('lets only admin and nurse copy schedules', function (string $role, int $status) {
    $actor = User::factory()->withRole($role)->create();
    $source = User::factory()->create(['facility_id' => $actor->facility_id]);
    $target = User::factory()->create(['facility_id' => $actor->facility_id]);
    scheduleFor($source, 1);

    $this->actingAs($actor)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $source->id,
        'target_user_id' => $target->id,
    ])->assertStatus($status);

    expect(StaffShift::where('user_id', $target->id)->count())->toBe($status === 200 ? 1 : 0);
})->with([
    'admin' => ['admin', 200],
    'nurse' => ['nurse', 200],
    'caregiver' => ['caregiver', 403],
    'nutritionist' => ['nutritionist', 403],
    'kitchen' => ['kitchen', 403],
    'familiar' => ['familiar', 403],
]);

it('rejects unauthorized copy requests before validating the payload', function () {
    $caregiver = User::factory()->withRole('caregiver')->create();

    $this->actingAs($caregiver)->postJson('/api/staff/copy-schedule', [])->assertStatus(403);
});

it('answers malformed copy payloads with 422 instead of failing', function (array $payload, string $invalidKey) {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', $payload)
        ->assertStatus(422)
        ->assertJsonValidationErrors($invalidKey);
})->with([
    'array source' => [['source_user_id' => [1], 'target_user_id' => 2], 'source_user_id'],
    'array target' => [['source_user_id' => 1, 'target_user_id' => ['a' => 2]], 'target_user_id'],
    'non numeric' => [['source_user_id' => 'abc', 'target_user_id' => 2], 'source_user_id'],
    'nested object' => [['source_user_id' => ['id' => 1], 'target_user_id' => ['id' => 2]], 'source_user_id'],
]);

it('replaces the whole grid even when source and target share the same hours', function () {
    $admin = User::factory()->withRole('admin')->create();
    $source = User::factory()->create(['facility_id' => $admin->facility_id]);
    $target = User::factory()->create(['facility_id' => $admin->facility_id]);

    scheduleFor($source, 1, '07:00:00', '15:00:00', ['notes' => 'new']);
    $old = scheduleFor($target, 1, '08:00:00', '16:00:00');

    // The target's old block is being replaced, so it must not count as a conflict.
    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $source->id,
        'target_user_id' => $target->id,
    ])->assertOk()->assertJsonCount(1, 'data');

    $this->assertSoftDeleted('staff_shifts', ['id' => $old->id]);
});

it('falls back to today when day_of_week is sent empty', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->getJson('/api/staff/coverage?day_of_week=')
        ->assertOk()
        ->assertJsonPath('data.day_of_week', now()->dayOfWeek);
});
