<?php

namespace Tests\Feature;

use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

const OVERVIEW_URL = '/api/nursing-notes/daily-overview';

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    // 2026-11-23 12:00 in Sao Paulo (UTC-3)
    $this->travelTo(Carbon::parse('2026-11-23 15:00:00', 'UTC'));

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseB = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityB->id]);

    $this->resident = fn (array $attributes = [], ?Facility $facility = null) => Resident::factory()->create(array_merge([
        'facility_id' => ($facility ?? $this->facilityA)->id,
        'status' => 'active',
    ], $attributes));

    $this->note = fn (Resident $resident, string $utc, ?User $author = null) => NursingNote::factory()->create([
        'resident_id' => $resident->id,
        'author_id' => ($author ?? $this->nurseA)->id,
        'recorded_at' => Carbon::parse($utc, 'UTC'),
    ]);
});

it('allows admin, nurse, head nurse and caregiver and blocks other roles', function () {
    foreach (['admin', 'nurse', 'caregiver'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
        $this->actingAs($user)->getJson(OVERVIEW_URL)->assertOk();
    }

    $headNurse = User::factory()->withRole('head_nurse')->create(['facility_id' => $this->facilityA->id]);
    $headNurse->assignRole('nurse');
    $this->actingAs($headNurse)->getJson(OVERVIEW_URL)->assertOk();

    foreach (['familiar', 'kitchen', 'nutritionist'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
        $this->actingAs($user)->getJson(OVERVIEW_URL)->assertForbidden();
    }
});

it('requires authentication', function () {
    $this->getJson(OVERVIEW_URL)->assertUnauthorized();
});

it('never shows residents or notes of another facility, nor counts them', function () {
    $mine = ($this->resident)(['name' => 'Mine']);
    $other = ($this->resident)(['name' => 'Other'], $this->facilityB);
    ($this->note)($other, '2026-11-23 14:00:00', $this->nurseB);

    $response = $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->assertOk();

    expect(collect($response->json('data'))->pluck('resident.id')->all())->toBe([$mine->id]);
    $response->assertJsonPath('meta.total', 1)->assertJsonPath('meta.completed', 0)->assertJsonPath('meta.pending', 1);
});

it('ignores client supplied facility and resident filters', function () {
    ($this->resident)();
    ($this->resident)([], $this->facilityB);

    $this->actingAs($this->nurseA)
        ->getJson(OVERVIEW_URL.'?facility_id='.$this->facilityB->id.'&resident_id=999')
        ->assertOk()
        ->assertJsonPath('meta.total', 1);
});

it('lists only active residents', function () {
    ($this->resident)(['name' => 'Active']);
    foreach (['leave', 'hospitalized', 'discharged', 'deceased', 'transferred', 'pre_admission'] as $status) {
        ($this->resident)(['status' => $status]);
    }

    $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.resident.name', 'Active');
});

it('uses the system time zone for the day boundaries', function () {
    $yesterdayLate = ($this->resident)(['name' => 'A']);
    $todayEarly = ($this->resident)(['name' => 'B']);
    $tomorrow = ($this->resident)(['name' => 'C']);

    // 23:30 local yesterday is already 2026-11-23 02:30 in UTC
    ($this->note)($yesterdayLate, '2026-11-23 02:30:00');
    // 00:10 local today
    ($this->note)($todayEarly, '2026-11-23 03:10:00');
    // exactly 00:00 local tomorrow belongs to tomorrow (half-open interval)
    ($this->note)($tomorrow, '2026-11-24 03:00:00');

    $response = $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->assertOk();
    $byName = collect($response->json('data'))->keyBy('resident.name');

    expect($byName['A']['status'])->toBe('pending')
        ->and($byName['B']['status'])->toBe('completed')
        ->and($byName['C']['status'])->toBe('pending');
    $response->assertJsonPath('meta.date', '2026-11-23')
        ->assertJsonPath('meta.next_day_at', '2026-11-24T03:00:00+00:00');
});

it('does not count soft deleted notes', function () {
    $resident = ($this->resident)();
    ($this->note)($resident, '2026-11-23 14:00:00')->delete();

    $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)
        ->assertJsonPath('data.0.status', 'pending')
        ->assertJsonPath('data.0.notes_today', 0);
});

it('reports notes_today, last_recorded_at and last_author', function () {
    $resident = ($this->resident)();
    $other = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id, 'name' => 'Latest Author']);
    ($this->note)($resident, '2026-11-23 10:00:00');
    ($this->note)($resident, '2026-11-23 14:00:00', $other);
    ($this->note)($resident, '2026-11-23 12:00:00');
    ($this->note)($resident, '2026-11-22 14:00:00'); // yesterday, ignored

    $row = $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->assertOk()->json('data.0');

    expect($row['status'])->toBe('completed')
        ->and($row['notes_today'])->toBe(3)
        ->and(Carbon::parse($row['last_recorded_at'])->utc()->toDateTimeString())->toBe('2026-11-23 14:00:00')
        ->and($row['last_author'])->toBe(['id' => $other->id, 'name' => 'Latest Author']);
});

it('breaks ties between equal recorded_at by the highest id', function () {
    $resident = ($this->resident)();
    $other = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    ($this->note)($resident, '2026-11-23 14:00:00');
    ($this->note)($resident, '2026-11-23 14:00:00', $other);

    $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)
        ->assertJsonPath('data.0.last_author.id', $other->id);
});

it('keeps total equal to completed plus pending and lists pending first by name', function () {
    $zoe = ($this->resident)(['name' => 'Zoe']);
    ($this->resident)(['name' => 'Bruno']);
    $ana = ($this->resident)(['name' => 'Ana']);
    ($this->resident)(['name' => 'Carla']);
    ($this->note)($ana, '2026-11-23 14:00:00');
    ($this->note)($zoe, '2026-11-23 14:00:00');

    $response = $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->assertOk();

    expect(collect($response->json('data'))->pluck('resident.name')->all())->toBe(['Bruno', 'Carla', 'Ana', 'Zoe']);
    expect(collect($response->json('data'))->pluck('status')->all())->toBe(['pending', 'pending', 'completed', 'completed']);
    $response->assertJsonPath('meta.facility_name', $this->facilityA->name)->assertJsonPath('meta.total', 4)->assertJsonPath('meta.completed', 2)->assertJsonPath('meta.pending', 2);
});

it('exposes only id and name of the author and a safe resident payload', function () {
    $resident = ($this->resident)();
    ($this->note)($resident, '2026-11-23 14:00:00');

    $row = $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->json('data.0');

    expect(array_keys($row['last_author']))->toBe(['id', 'name'])
        ->and(array_keys($row['resident']))->toBe(['id', 'name', 'birth_date', 'room', 'wing', 'care_status', 'photo_url'])
        ->and(array_keys($row))->toBe(['resident', 'status', 'notes_today', 'last_recorded_at', 'last_author']);
});

it('dispatches the record accessed audit event', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->assertOk();

    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === NursingNote::class && $event->residentId === null && $event->action === 'view');
});

it('runs a constant number of queries', function () {
    $count = function () {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->actingAs($this->nurseA)->getJson(OVERVIEW_URL)->assertOk();

        return count(DB::getQueryLog());
    };

    $first = ($this->resident)();
    ($this->note)($first, '2026-11-23 14:00:00');
    $count(); // warm up permission caches
    $withOne = $count();

    for ($i = 0; $i < 19; $i++) {
        $resident = ($this->resident)();
        ($this->note)($resident, '2026-11-23 14:00:00', User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]));
    }

    expect($count())->toBe($withOne);
});
