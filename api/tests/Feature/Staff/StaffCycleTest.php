<?php

use App\Models\Facility;
use App\Models\StaffScheduleCycle;
use App\Models\StaffShift;
use App\Models\User;
use App\Support\StaffCycle;
use App\Support\StaffShiftOverlap;
use Carbon\CarbonImmutable;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

// 2026-11-15 is a Sunday: cycle week 0 starts there, week 1 on 2026-11-22.
const CYCLE_ANCHOR = '2026-11-15';

/**
 * A 12x36 day as in the real schedule: 07:00–19:00 with two rests and lunch.
 *
 * @return array<int, array<string, mixed>>
 */
function twelveHourDay(int $day, int $week): array
{
    $base = ['day_of_week' => $day, 'week_index' => $week];

    return [
        [...$base, 'start_time' => '07:00', 'end_time' => '10:00', 'block_type' => 'work'],
        [...$base, 'start_time' => '10:00', 'end_time' => '10:30', 'block_type' => 'break', 'notes' => 'Rest'],
        [...$base, 'start_time' => '10:30', 'end_time' => '12:00', 'block_type' => 'work'],
        [...$base, 'start_time' => '12:00', 'end_time' => '13:00', 'block_type' => 'break', 'notes' => 'Lunch'],
        [...$base, 'start_time' => '13:00', 'end_time' => '16:30', 'block_type' => 'work'],
        [...$base, 'start_time' => '16:30', 'end_time' => '16:45', 'block_type' => 'break', 'notes' => 'Rest'],
        [...$base, 'start_time' => '16:45', 'end_time' => '19:00', 'block_type' => 'work'],
    ];
}

/** Every other day: Sun/Tue/Thu/Sat in week 0 and Mon/Wed/Fri in week 1. */
function twelveByThirtySixBlocks(): array
{
    $blocks = [];

    foreach ([0, 2, 4, 6] as $day) {
        $blocks = [...$blocks, ...twelveHourDay($day, 0)];
    }
    foreach ([1, 3, 5] as $day) {
        $blocks = [...$blocks, ...twelveHourDay($day, 1)];
    }

    return $blocks;
}

function cycleSyncUrl(User $employee): string
{
    return "/api/users/{$employee->id}/weekly-schedule";
}

function twelveByThirtySixEmployee(User $manager, string $role = 'caregiver', string $anchor = CYCLE_ANCHOR): User
{
    $employee = User::factory()->withRole($role)->create(['facility_id' => $manager->facility_id]);
    StaffScheduleCycle::factory()->twelveByThirtySix($anchor)->create([
        'facility_id' => $manager->facility_id,
        'user_id' => $employee->id,
    ]);

    return $employee;
}

// ---------------------------------------------------------------------------
// Week arithmetic
// ---------------------------------------------------------------------------

it('resolves the cycle week of a date', function () {
    $anchor = CarbonImmutable::parse(CYCLE_ANCHOR);
    $week = fn (string $date, int $cycle = 2) => StaffCycle::weekIndex($cycle, $anchor, CarbonImmutable::parse($date));

    expect($week('2026-11-15'))->toBe(0)
        ->and($week('2026-11-21'))->toBe(0)   // Saturday of week 0
        ->and($week('2026-11-22'))->toBe(1)
        ->and($week('2026-11-28'))->toBe(1)
        ->and($week('2026-11-29'))->toBe(0)
        ->and($week('2026-11-08'))->toBe(1)   // before the anchor: cycle extends backwards
        ->and($week('2026-11-01'))->toBe(0)
        ->and($week('2026-11-22', 1))->toBe(0)  // 1-week cycle is always week 0
        ->and(StaffCycle::weekIndex(2, null, CarbonImmutable::parse('2026-11-22')))->toBe(0);
});

it('normalizes the anchor date to the Sunday that starts the week', function () {
    $cycle = StaffScheduleCycle::factory()->create(['cycle_weeks' => 2, 'anchor_date' => '2026-11-18']); // Wednesday

    expect($cycle->refresh()->anchor_date->toDateString())->toBe('2026-11-15');
});

// ---------------------------------------------------------------------------
// Overlap across the cycle
// ---------------------------------------------------------------------------

it('lets the same hours coexist on the same weekday of different cycle weeks', function () {
    $weekA = ['day_of_week' => 2, 'week_index' => 0, 'start_time' => '07:00', 'end_time' => '19:00'];
    $weekB = [...$weekA, 'week_index' => 1];

    expect(StaffShiftOverlap::overlaps($weekA, $weekB, 2))->toBeFalse()
        ->and(StaffShiftOverlap::overlaps($weekA, [...$weekA], 2))->toBeTrue();
});

it('wraps overnight blocks around the whole cycle', function () {
    $saturdayWeekB = ['day_of_week' => 6, 'week_index' => 1, 'start_time' => '19:00', 'end_time' => '07:00'];
    $sundayWeekA = ['day_of_week' => 0, 'week_index' => 0, 'start_time' => '06:00', 'end_time' => '10:00'];
    $sundayWeekB = ['day_of_week' => 0, 'week_index' => 1, 'start_time' => '06:00', 'end_time' => '10:00'];

    // Last night of the cycle runs into the first morning of the next cycle.
    expect(StaffShiftOverlap::overlaps($saturdayWeekB, $sundayWeekA, 2))->toBeTrue()
        // ...but not into the Sunday of its own week (a week earlier).
        ->and(StaffShiftOverlap::overlaps($saturdayWeekB, $sundayWeekB, 2))->toBeFalse();

    // Saturday of week A runs into Sunday of week B.
    $saturdayWeekA = [...$saturdayWeekB, 'week_index' => 0];
    expect(StaffShiftOverlap::overlaps($saturdayWeekA, $sundayWeekB, 2))->toBeTrue()
        ->and(StaffShiftOverlap::overlaps($saturdayWeekA, $sundayWeekA, 2))->toBeFalse();
});

// ---------------------------------------------------------------------------
// 12x36: saving the schedule and its cycle
// ---------------------------------------------------------------------------

it('saves a 12x36 schedule together with its 2-week cycle', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $joana = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);

    $response = $this->actingAs($nurse)->putJson(cycleSyncUrl($joana), [
        'cycle_weeks' => 2,
        'anchor_date' => '2026-11-18', // any date of week 0
        'blocks' => twelveByThirtySixBlocks(),
    ]);

    $response->assertOk()
        ->assertJsonCount(49, 'data') // 7 days x 7 blocks
        ->assertJsonPath('meta.cycle.cycle_weeks', 2)
        ->assertJsonPath('meta.cycle.anchor_date', CYCLE_ANCHOR);

    expect(StaffShift::where('user_id', $joana->id)->where('week_index', 0)->pluck('day_of_week')->unique()->sort()->values()->all())
        ->toBe([0, 2, 4, 6])
        ->and(StaffShift::where('user_id', $joana->id)->where('week_index', 1)->pluck('day_of_week')->unique()->sort()->values()->all())
        ->toBe([1, 3, 5]);

    $this->actingAs($nurse)->getJson("/api/users/{$joana->id}/schedule-cycle")
        ->assertOk()
        ->assertJsonPath('data.cycle_weeks', 2)
        ->assertJsonPath('data.anchor_date', CYCLE_ANCHOR);
});

it('keeps the current cycle when the payload does not mention it', function () {
    $admin = User::factory()->withRole('admin')->create();
    $joana = twelveByThirtySixEmployee($admin);

    $this->actingAs($admin)->putJson(cycleSyncUrl($joana), ['blocks' => twelveHourDay(2, 1)])
        ->assertOk()
        ->assertJsonPath('meta.cycle.cycle_weeks', 2);

    expect($joana->scheduleCycle()->first()->cycle_weeks)->toBe(2);
});

it('defaults to a 1-week cycle (5x2, 6x1) without any stored cycle', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->getJson("/api/users/{$employee->id}/schedule-cycle")
        ->assertOk()
        ->assertJsonPath('data.cycle_weeks', 1)
        ->assertJsonPath('data.anchor_date', null)
        ->assertJsonPath('data.current_week_index', 0);

    // Plain weekly grids keep working untouched.
    $this->actingAs($admin)->putJson(cycleSyncUrl($employee), ['blocks' => [
        ['day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '17:00'],
    ]])->assertOk()->assertJsonPath('data.0.week_index', 0);
});

it('rejects invalid cycle settings when syncing', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = User::factory()->create(['facility_id' => $admin->facility_id]);
    $block = ['day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '17:00'];

    // Week B block without a 2-week cycle.
    $this->actingAs($admin)->putJson(cycleSyncUrl($employee), ['blocks' => [[...$block, 'week_index' => 1]]])
        ->assertStatus(422)->assertJsonValidationErrors('blocks.0.week_index');

    // A 2-week cycle needs an anchor date.
    $this->actingAs($admin)->putJson(cycleSyncUrl($employee), ['cycle_weeks' => 2, 'blocks' => []])
        ->assertStatus(422)->assertJsonValidationErrors('anchor_date');

    // Unsupported length and bad date format.
    $this->actingAs($admin)->putJson(cycleSyncUrl($employee), ['cycle_weeks' => 3, 'blocks' => []])
        ->assertStatus(422)->assertJsonValidationErrors('cycle_weeks');
    $this->actingAs($admin)->putJson(cycleSyncUrl($employee), ['cycle_weeks' => 2, 'anchor_date' => '15/11/2026', 'blocks' => []])
        ->assertStatus(422)->assertJsonValidationErrors('anchor_date');

    expect(StaffScheduleCycle::where('user_id', $employee->id)->exists())->toBeFalse();
});

it('refuses to shrink a 2-week cycle while the payload still has week B blocks', function () {
    $admin = User::factory()->withRole('admin')->create();
    $joana = twelveByThirtySixEmployee($admin);
    $existing = StaffShift::factory()->create([
        'facility_id' => $admin->facility_id, 'user_id' => $joana->id, 'week_index' => 1, 'day_of_week' => 1,
    ]);

    $this->actingAs($admin)->putJson(cycleSyncUrl($joana), [
        'cycle_weeks' => 1,
        'blocks' => twelveHourDay(2, 1),
    ])->assertStatus(422)->assertJsonValidationErrors('blocks.0.week_index');

    // Nothing changed.
    expect($joana->scheduleCycle()->first()->cycle_weeks)->toBe(2)
        ->and(StaffShift::where('user_id', $joana->id)->pluck('id')->all())->toBe([$existing->id]);

    // Dropping the week B blocks in the same save is fine.
    $this->actingAs($admin)->putJson(cycleSyncUrl($joana), [
        'cycle_weeks' => 1,
        'blocks' => twelveHourDay(2, 0),
    ])->assertOk()->assertJsonPath('meta.cycle.cycle_weeks', 1);
});

it('rejects overlaps inside a week and across the cycle wrap', function () {
    $admin = User::factory()->withRole('admin')->create();
    $joana = twelveByThirtySixEmployee($admin);

    $this->actingAs($admin)->putJson(cycleSyncUrl($joana), ['blocks' => [
        ['day_of_week' => 2, 'week_index' => 0, 'start_time' => '07:00', 'end_time' => '19:00'],
        ['day_of_week' => 2, 'week_index' => 0, 'start_time' => '18:00', 'end_time' => '20:00'],
    ]])->assertStatus(422)->assertJsonValidationErrors('blocks.1.start_time');

    // Saturday night of week B runs into Sunday morning of week A.
    $this->actingAs($admin)->putJson(cycleSyncUrl($joana), ['blocks' => [
        ['day_of_week' => 6, 'week_index' => 1, 'start_time' => '19:00', 'end_time' => '07:00'],
        ['day_of_week' => 0, 'week_index' => 0, 'start_time' => '06:00', 'end_time' => '10:00'],
    ]])->assertStatus(422);

    // Same weekday and hours in the other cycle week is the whole point.
    $this->actingAs($admin)->putJson(cycleSyncUrl($joana), ['blocks' => [
        ['day_of_week' => 2, 'week_index' => 0, 'start_time' => '07:00', 'end_time' => '19:00'],
        ['day_of_week' => 2, 'week_index' => 1, 'start_time' => '07:00', 'end_time' => '19:00'],
    ]])->assertOk()->assertJsonCount(2, 'data');
});

// ---------------------------------------------------------------------------
// Single blocks
// ---------------------------------------------------------------------------

it('validates the week index of single blocks against the employee cycle', function () {
    $admin = User::factory()->withRole('admin')->create();
    $weekly = User::factory()->create(['facility_id' => $admin->facility_id]);
    $joana = twelveByThirtySixEmployee($admin);
    $payload = fn (User $employee, array $extra = []) => [
        'user_id' => $employee->id, 'day_of_week' => 2, 'start_time' => '07:00', 'end_time' => '19:00', ...$extra,
    ];

    $this->actingAs($admin)->postJson('/api/staff-shifts', $payload($weekly, ['week_index' => 1]))
        ->assertStatus(422)->assertJsonValidationErrors('week_index');
    $this->actingAs($admin)->postJson('/api/staff-shifts', $payload($weekly, ['week_index' => 2]))
        ->assertStatus(422)->assertJsonValidationErrors('week_index');

    $this->actingAs($admin)->postJson('/api/staff-shifts', $payload($joana, ['week_index' => 0]))
        ->assertStatus(201)->assertJsonPath('data.week_index', 0);
    // Same weekday and hours in the other week does not conflict...
    $second = $this->actingAs($admin)->postJson('/api/staff-shifts', $payload($joana, ['week_index' => 1]))
        ->assertStatus(201);
    // ...but the same week does.
    $this->actingAs($admin)->postJson('/api/staff-shifts', $payload($joana, ['week_index' => 0, 'start_time' => '18:00', 'end_time' => '20:00']))
        ->assertStatus(422);

    // Moving a block onto an occupied week is refused on update too.
    $this->actingAs($admin)->putJson('/api/staff-shifts/'.$second->json('data.id'), ['week_index' => 0])
        ->assertStatus(422)->assertJsonValidationErrors('start_time');

    $this->actingAs($admin)->getJson("/api/staff-shifts?user_id={$joana->id}&week_index=1")
        ->assertJsonCount(1, 'data');
});

// ---------------------------------------------------------------------------
// Coverage by date
// ---------------------------------------------------------------------------

it('counts a 12x36 employee only on the days of the right cycle week', function () {
    $admin = User::factory()->withRole('admin')->create();
    $joana = twelveByThirtySixEmployee($admin);
    $maria = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    // Joana: Sundays of week 0 and Mondays of week 1. Maria: every Sunday (1-week cycle).
    StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $joana->id, 'day_of_week' => 0, 'week_index' => 0]);
    StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $joana->id, 'day_of_week' => 1, 'week_index' => 1]);
    StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $maria->id, 'day_of_week' => 0]);

    $employeesOn = fn (string $date) => $this->actingAs($admin)->getJson("/api/staff/coverage?date={$date}")
        ->assertOk()->json('data.roles.caregiver.employees') ?? 0;

    expect($employeesOn('2026-11-15'))->toBe(2)   // Sunday, week 0: Joana + Maria
        ->and($employeesOn('2026-11-22'))->toBe(1) // Sunday, week 1: only Maria
        ->and($employeesOn('2026-11-29'))->toBe(2) // Sunday, week 0 again
        ->and($employeesOn('2026-11-23'))->toBe(1) // Monday, week 1: Joana
        ->and($employeesOn('2026-11-16'))->toBe(0); // Monday, week 0: nobody

    $this->actingAs($admin)->getJson('/api/staff/coverage?date=2026-11-23')
        ->assertJsonPath('data.date', '2026-11-23')
        ->assertJsonPath('data.day_of_week', 1);
});

it('validates the coverage date', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->getJson('/api/staff/coverage?date=15/11/2026')
        ->assertStatus(422)->assertJsonValidationErrors('date');
    // 2026-11-15 is a Sunday (0), not a Monday (1).
    $this->actingAs($admin)->getJson('/api/staff/coverage?date=2026-11-15&day_of_week=1')
        ->assertStatus(422)->assertJsonValidationErrors('day_of_week');
    $this->actingAs($admin)->getJson('/api/staff/coverage?date=2026-11-15&day_of_week=0')
        ->assertOk();
});

// ---------------------------------------------------------------------------
// Copying 12x36 schedules
// ---------------------------------------------------------------------------

it('copies a 12x36 schedule with its cycle to a colleague', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $joana = twelveByThirtySixEmployee($nurse);
    $ana = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);
    StaffShift::factory()->create(['facility_id' => $nurse->facility_id, 'user_id' => $ana->id, 'day_of_week' => 3]);

    foreach (twelveHourDay(0, 0) as $block) {
        StaffShift::create([
            ...$block,
            'facility_id' => $nurse->facility_id, 'user_id' => $joana->id,
            'is_active' => true,
        ]);
    }
    foreach (twelveHourDay(1, 1) as $block) {
        StaffShift::create([...$block, 'facility_id' => $nurse->facility_id, 'user_id' => $joana->id]);
    }

    $this->actingAs($nurse)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $joana->id,
        'target_user_id' => $ana->id,
    ])->assertOk()
        ->assertJsonCount(14, 'data')
        ->assertJsonPath('meta.cycle.cycle_weeks', 2)
        ->assertJsonPath('meta.cycle.anchor_date', CYCLE_ANCHOR);

    expect(StaffShift::where('user_id', $ana->id)->where('week_index', 1)->count())->toBe(7)
        ->and(StaffShift::where('user_id', $ana->id)->where('day_of_week', 3)->count())->toBe(0);
});

it('lets the copy give the colleague the opposite alternation', function () {
    $admin = User::factory()->withRole('admin')->create();
    $joana = twelveByThirtySixEmployee($admin);
    $ana = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $joana->id, 'day_of_week' => 0, 'week_index' => 0]);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $joana->id,
        'target_user_id' => $ana->id,
        'anchor_date' => '2026-11-22', // Ana's week 0 is Joana's week 1
    ])->assertOk()->assertJsonPath('meta.cycle.anchor_date', '2026-11-22');

    // Sunday 2026-11-15: Joana works (week 0), Ana (shifted by a week) does not.
    $coverage = $this->actingAs($admin)->getJson('/api/staff/coverage?date=2026-11-15')->json('data');
    expect($coverage['totals']['employees'])->toBe(1);
    // Sunday 2026-11-22 is the other way round.
    $coverage = $this->actingAs($admin)->getJson('/api/staff/coverage?date=2026-11-22')->json('data');
    expect($coverage['totals']['employees'])->toBe(1);
});

it('resets the target to a 1-week cycle when copying a plain weekly grid', function () {
    $admin = User::factory()->withRole('admin')->create();
    $weekly = User::factory()->create(['facility_id' => $admin->facility_id]);
    StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $weekly->id, 'day_of_week' => 1]);
    $joana = twelveByThirtySixEmployee($admin);
    $oldWeekB = StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $joana->id, 'week_index' => 1, 'day_of_week' => 2]);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $weekly->id,
        'target_user_id' => $joana->id,
    ])->assertOk()->assertJsonPath('meta.cycle.cycle_weeks', 1);

    $this->assertSoftDeleted('staff_shifts', ['id' => $oldWeekB->id]);
    expect($joana->scheduleCycle()->first()->cycle_weeks)->toBe(1);
});

it('copies a single weekday only between employees on the same cycle', function () {
    $admin = User::factory()->withRole('admin')->create();
    $joana = twelveByThirtySixEmployee($admin);
    $weekly = User::factory()->create(['facility_id' => $admin->facility_id]);
    $otherJoana = twelveByThirtySixEmployee($admin, anchor: '2026-11-22');
    StaffShift::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $joana->id, 'day_of_week' => 2, 'week_index' => 1]);

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $joana->id, 'target_user_id' => $weekly->id, 'day_of_week' => 2,
    ])->assertStatus(422)->assertJsonValidationErrors('day_of_week');

    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $joana->id, 'target_user_id' => $otherJoana->id, 'day_of_week' => 2,
    ])->assertOk();

    expect(StaffShift::where('user_id', $otherJoana->id)->where('week_index', 1)->where('day_of_week', 2)->count())->toBe(1);

    // The anchor only makes sense for a whole-schedule copy.
    $this->actingAs($admin)->postJson('/api/staff/copy-schedule', [
        'source_user_id' => $joana->id, 'target_user_id' => $otherJoana->id, 'day_of_week' => 2, 'anchor_date' => '2026-11-22',
    ])->assertStatus(422)->assertJsonValidationErrors('anchor_date');
});

// ---------------------------------------------------------------------------
// Reading the cycle: permissions and isolation
// ---------------------------------------------------------------------------

it('lets managers read any cycle of the facility and staff only their own', function () {
    $facility = Facility::factory()->create();
    $colleague = User::factory()->create(['facility_id' => $facility->id]);

    foreach (['admin' => 200, 'nurse' => 200, 'caregiver' => 403, 'nutritionist' => 403, 'kitchen' => 403, 'familiar' => 403] as $role => $status) {
        $actor = User::factory()->withRole($role)->create(['facility_id' => $facility->id]);

        $this->actingAs($actor)->getJson("/api/users/{$colleague->id}/schedule-cycle")->assertStatus($status);
    }

    foreach (['caregiver', 'nutritionist', 'kitchen'] as $role) {
        $actor = User::factory()->withRole($role)->create(['facility_id' => $facility->id]);

        $this->actingAs($actor)->getJson("/api/users/{$actor->id}/schedule-cycle")->assertOk();
    }

    $familiar = User::factory()->withRole('familiar')->create(['facility_id' => $facility->id]);
    $this->actingAs($familiar)->getJson("/api/users/{$familiar->id}/schedule-cycle")->assertStatus(403);
});

it('never exposes the cycle of another facility', function (string $role) {
    $actor = User::factory()->withRole($role)->create();
    $foreign = twelveByThirtySixEmployee(User::factory()->create());

    $this->actingAs($actor)->getJson("/api/users/{$foreign->id}/schedule-cycle")
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($actor)->putJson(cycleSyncUrl($foreign), ['cycle_weeks' => 1, 'blocks' => []])->assertStatus(403);

    expect($foreign->scheduleCycle()->first()->cycle_weeks)->toBe(2);
})->with(['admin', 'nurse']);

it('does not let non-managers change cycles', function (string $role) {
    $actor = User::factory()->withRole($role)->create();
    $employee = User::factory()->create(['facility_id' => $actor->facility_id]);

    $this->actingAs($actor)->putJson(cycleSyncUrl($employee), [
        'cycle_weeks' => 2, 'anchor_date' => CYCLE_ANCHOR, 'blocks' => [],
    ])->assertStatus(403);

    expect(StaffScheduleCycle::where('user_id', $employee->id)->exists())->toBeFalse();
})->with(['caregiver', 'nutritionist', 'kitchen', 'familiar']);
