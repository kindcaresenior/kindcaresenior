<?php

use App\Enums\IngestionStatus;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;

/*
 | Nutrition report on civil dates of the system time zone (TASK-728d).
 | Timestamps below are UTC unless the comment says otherwise.
 */

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]);
    $this->caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id, 'name' => 'Ana Costa', 'room' => '101']);

    $this->zone = function (string $zone): void {
        SystemSetting::query()->updateOrCreate(['key' => 'default_timezone'], ['value' => $zone]);
    };
    ($this->zone)('America/Sao_Paulo');

    $this->meal = fn (string $utc) => MealIngestionLog::create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->caregiver->id,
        'ingestion_status' => IngestionStatus::FULL_100->value,
        'has_incident' => false,
        'recorded_at' => Carbon::parse($utc, 'UTC'),
    ]);

    $this->hydration = fn (string $utc, int $ml = 100) => HydrationLog::create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->caregiver->id,
        'amount_ml' => $ml,
        'recorded_at' => Carbon::parse($utc, 'UTC'),
    ]);

    $this->prescription = fn (array $attributes) => NutritionalPrescription::factory()->create(array_merge([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'dietitian_id' => $this->admin->id,
        'is_active' => false,
        'valid_from' => '2026-01-01 00:00:00',
        'valid_until' => null,
    ], $attributes));

    $this->report = fn (string $query = '') => $this->actingAs($this->admin)->getJson('/api/reports/nutrition'.$query);

    $this->row = fn ($response) => collect($response->json('data.by_resident'))->firstWhere('resident_id', $this->resident->id);
});

afterEach(fn () => Carbon::setTestNow());

it('defaults the period to the local date of the system time zone', function () {
    // 01:30 UTC on 27/11 is still 22:30 of 26/11 in São Paulo.
    Carbon::setTestNow(Carbon::parse('2026-11-27 01:30:00', 'UTC'));

    ($this->report)()->assertOk()
        ->assertJsonPath('data.period.from', '2026-10-28')
        ->assertJsonPath('data.period.to', '2026-11-26');

    // Only `to`: `from` is 29 calendar days before the given date.
    ($this->report)('?to=2026-03-10')->assertOk()
        ->assertJsonPath('data.period.from', '2026-02-09')
        ->assertJsonPath('data.period.to', '2026-03-10');
});

it('rejects invalid, inverted and too long periods with 422', function (string $query, string $field) {
    ($this->report)($query)->assertStatus(422)->assertJsonValidationErrors([$field]);
})->with([
    'invalid from' => ['?from=2026-13-01&to=2026-11-26', 'from'],
    'invalid to' => ['?from=2026-11-01&to=26-11-2026', 'to'],
    'inverted' => ['?from=2026-11-26&to=2026-11-01', 'to'],
    'over the limit' => ['?from=2025-01-01&to=2026-11-26', 'to'],
]);

it('rejects dates sent as arrays with 422, in JSON and CSV', function (string $query, string $field) {
    ($this->report)($query)->assertStatus(422)->assertJsonValidationErrors([$field]);
    $this->actingAs($this->admin)->getJson('/api/reports/nutrition/export'.$query)
        ->assertStatus(422)->assertJsonValidationErrors([$field]);
})->with([
    'to as array' => ['?to[]=2026-11-26', 'to'],
    'from as array' => ['?from[]=2026-11-01&to=2026-11-26', 'from'],
]);

it('counts logs from the local midnight of from up to the local midnight after to', function () {
    // São Paulo is UTC-3: 26/11 local runs from 26/11 03:00 to 27/11 03:00 UTC.
    foreach (['2026-11-26 03:00:00', '2026-11-27 01:00:00'] as $inside) { // 00:00 and 22:00 local
        ($this->meal)($inside);
        ($this->hydration)($inside);
    }
    foreach (['2026-11-26 02:59:00', '2026-11-27 03:00:00'] as $outside) { // 25/11 23:59 and 27/11 00:00 local
        ($this->meal)($outside);
        ($this->hydration)($outside);
    }

    $response = ($this->report)('?from=2026-11-26&to=2026-11-26')->assertOk()
        ->assertJsonPath('data.period.from', '2026-11-26')
        ->assertJsonPath('data.period.to', '2026-11-26')
        ->assertJsonPath('data.summary.meals_logged', 2)
        ->assertJsonPath('data.summary.hydration_ml_total', 200);

    expect(($this->row)($response)['hydration_days'])->toBe(1);
});

it('counts hydration days by local date, not by UTC date', function () {
    ($this->prescription)(['hydration_target_ml' => 1000, 'is_active' => true]);
    // 10:00 and 22:00 of the same local day 26/11; the second is 27/11 in UTC.
    ($this->hydration)('2026-11-26 13:00:00', 300);
    ($this->hydration)('2026-11-27 01:00:00', 300);
    // 10:00 and 22:00 of 25/11 local; the second is 26/11 in UTC.
    ($this->hydration)('2026-11-25 13:00:00', 200);
    ($this->hydration)('2026-11-26 01:00:00', 200);

    $row = ($this->row)(($this->report)('?from=2026-11-25&to=2026-11-26')->assertOk());

    // Local days: 25/11 (400 ml) and 26/11 (600 ml) -> 2 days, average 500 ml.
    // By UTC date it would be three days (25, 26 and 27/11).
    expect($row['hydration_ml_total'])->toBe(1000)
        ->and($row['hydration_days'])->toBe(2)
        ->and($row['hydration_percentage'])->toEqual(50);
});

it('splits 25/11 22:00 and 26/11 10:00 local into two days although both are 26/11 in UTC', function () {
    ($this->hydration)('2026-11-26 01:00:00', 400); // 25/11 22:00 local
    ($this->hydration)('2026-11-26 13:00:00', 400); // 26/11 10:00 local

    $row = ($this->row)(($this->report)('?from=2026-11-25&to=2026-11-26')->assertOk());

    expect($row['hydration_days'])->toBe(2)->and($row['hydration_ml_total'])->toBe(800);
});

it('follows 23- and 25-hour local days', function (string $date, string $first, string $last, string $nextMidnight, array $repeated) {
    ($this->zone)('America/New_York');
    ($this->hydration)($first);
    ($this->hydration)($last);
    ($this->hydration)($nextMidnight); // belongs to the next day
    foreach ($repeated as $instant) {
        ($this->hydration)($instant);
    }

    $response = ($this->report)("?from={$date}&to={$date}")->assertOk();
    $row = ($this->row)($response);

    expect($row['hydration_ml_total'])->toBe(100 * (2 + count($repeated)))
        ->and($row['hydration_days'])->toBe(1);
})->with([
    // 08/03/2026: 00:00 EST (05:00 UTC) to 00:00 EDT on 09/03 (04:00 UTC), 23 hours.
    '23-hour day' => ['2026-03-08', '2026-03-08 05:00:00', '2026-03-09 03:59:00', '2026-03-09 04:00:00', []],
    // 01/11/2026: 00:00 EDT (04:00 UTC) to 00:00 EST on 02/11 (05:00 UTC), 25 hours.
    // 01:30 happens twice (05:30 and 06:30 UTC): both count for the same day.
    '25-hour day' => ['2026-11-01', '2026-11-01 04:00:00', '2026-11-02 04:59:00', '2026-11-02 05:00:00', ['2026-11-01 05:30:00', '2026-11-01 06:30:00']],
]);

it('picks the hydration target of the last local day', function (string $zone, string $to, array $prescriptions, ?int $expected) {
    ($this->zone)($zone);
    foreach ($prescriptions as $attributes) {
        ($this->prescription)($attributes);
    }
    ($this->hydration)($to.' 12:00:00', 500);

    $row = ($this->row)(($this->report)("?from={$to}&to={$to}")->assertOk());

    expect($row['hydration_target_ml'])->toBe($expected);
})->with([
    // São Paulo, to = 26/11: local start of 26/11 is 03:00 UTC.
    'closed at 22:00 local of to counts' => ['America/Sao_Paulo', '2026-11-26', [
        ['hydration_target_ml' => 1500, 'valid_until' => '2026-11-27 01:00:00'],
    ], 1500],
    'closed exactly at the start of to does not count' => ['America/Sao_Paulo', '2026-11-26', [
        ['hydration_target_ml' => 1500, 'valid_until' => '2026-11-26 03:00:00'],
    ], null],
    'closed before taking effect is never chosen' => ['America/Sao_Paulo', '2026-11-26', [
        ['hydration_target_ml' => 1500, 'valid_from' => '2026-11-01 00:00:00'],
        // Starts 26/11 but closed at 26/11 02:00 UTC, before its own local start.
        ['hydration_target_ml' => 2200, 'valid_from' => '2026-11-26 00:00:00', 'valid_until' => '2026-11-26 02:00:00'],
    ], 1500],
    'a midnight UTC date-only value is an instant: 31/05 00:00 UTC does not cover 31/05' => ['America/Sao_Paulo', '2026-05-31', [
        ['hydration_target_ml' => 2000, 'valid_until' => '2026-05-31 00:00:00'],
    ], null],
    // to + 1 day starts at 27/11 00:00 UTC, which is still the evening of 26/11 locally.
    'the prescription of to + 1 day is left out' => ['America/Sao_Paulo', '2026-11-26', [
        ['hydration_target_ml' => 1500, 'valid_from' => '2026-11-01 00:00:00'],
        ['hydration_target_ml' => 2500, 'valid_from' => '2026-11-27 00:00:00'],
    ], 1500],
    // Replacement on the same start date: both are eligible on 26/11 and the
    // version created last wins, even with the same created_at second.
    'same-day replacement: the newer version wins' => ['America/Sao_Paulo', '2026-11-26', [
        ['hydration_target_ml' => 1000, 'valid_from' => '2026-11-26 00:00:00', 'valid_until' => '2026-11-26 15:00:00'],
        ['hydration_target_ml' => 2000, 'valid_from' => '2026-11-26 00:00:00', 'is_active' => true],
    ], 2000],
    // The historical rule comes first: a later start date beats a newer row.
    'a later valid_from beats a version created afterwards' => ['America/Sao_Paulo', '2026-11-26', [
        ['hydration_target_ml' => 1800, 'valid_from' => '2026-11-20 00:00:00'],
        ['hydration_target_ml' => 1200, 'valid_from' => '2026-11-10 00:00:00'],
    ], 1800],
    // Tokyo is UTC+9: the exclusive end of 26/11 is 26/11 15:00 UTC, same UTC date.
    'Tokyo: the prescription of to counts' => ['Asia/Tokyo', '2026-11-26', [
        ['hydration_target_ml' => 1500, 'valid_from' => '2026-11-01 00:00:00'],
        ['hydration_target_ml' => 2500, 'valid_from' => '2026-11-26 00:00:00'],
    ], 2500],
]);

it('uses the replacement created through POST on the same day', function () {
    // 12:00 local on 26/11 in São Paulo; the second POST replaces the first.
    Carbon::setTestNow(Carbon::parse('2026-11-26 15:00:00', 'UTC'));
    $nutritionist = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facility->id]);
    $payload = fn (int $target) => [
        'resident_id' => $this->resident->id,
        'diet_type' => 'general',
        'route' => 'oral',
        'thickening_level' => 'none',
        'caloric_target_kcal' => 2000,
        'hydration_target_ml' => $target,
        'valid_from' => '2026-11-26',
    ];
    $this->actingAs($nutritionist)->postJson('/api/nutritional-prescriptions', $payload(1000))->assertCreated();
    $this->actingAs($nutritionist)->postJson('/api/nutritional-prescriptions', $payload(2000))->assertCreated();
    ($this->hydration)('2026-11-26 14:00:00', 800);

    $response = ($this->report)('?from=2026-11-26&to=2026-11-26')->assertOk()
        ->assertJsonPath('data.summary.residents_below_hydration_target', 1);
    $row = ($this->row)($response);

    expect($row['hydration_target_ml'])->toBe(2000)
        ->and($row['hydration_percentage'])->toEqual(40);
});

it('exports the same rows as by_resident and names the file after the civil date of to', function () {
    // São Paulo: the exclusive end of 26/11 is 27/11 03:00 UTC, another UTC
    // date; the file name must keep the civil date of `to`.
    ($this->prescription)(['hydration_target_ml' => 1000, 'is_active' => true]);
    ($this->meal)('2026-11-26 15:00:00');
    ($this->hydration)('2026-11-26 13:00:00', 300);
    ($this->hydration)('2026-11-27 01:00:00', 300); // 26/11 22:00 local
    ($this->hydration)('2026-11-26 01:00:00', 200); // 25/11 22:00 local

    $query = '?from=2026-11-25&to=2026-11-26';
    $json = ($this->row)(($this->report)($query)->assertOk());

    $response = $this->actingAs($this->admin)->get('/api/reports/nutrition/export'.$query)
        ->assertOk()
        ->assertDownload('nutrition-2026-11-26.csv');
    $lines = explode("\n", trim(substr($response->streamedContent(), 3)));
    $header = str_getcsv($lines[0], ';');
    $csv = array_combine($header, str_getcsv($lines[1], ';'));

    expect(count($lines))->toBe(2)
        ->and((int) $csv['resident_id'])->toBe($json['resident_id'])
        ->and((int) $csv['meals_logged'])->toBe($json['meals_logged'])
        ->and((int) $csv['hydration_ml_total'])->toBe($json['hydration_ml_total'])
        ->and((int) $csv['hydration_days'])->toBe($json['hydration_days'])
        ->and((int) $csv['hydration_target_ml'])->toBe($json['hydration_target_ml'])
        ->and((float) $csv['hydration_percentage'])->toEqual($json['hydration_percentage'])
        ->and($json['hydration_days'])->toBe(2);
});

it('matches the caregiver daily total and the dashboard alert for a one-day report', function () {
    // 16:00 local on 26/11 in São Paulo, after the 15:00 hydration cut-off.
    Carbon::setTestNow(Carbon::parse('2026-11-26 19:00:00', 'UTC'));
    $this->resident->update(['status' => 'active']);
    ($this->prescription)(['hydration_target_ml' => 2000, 'is_active' => true]);
    ($this->hydration)('2026-11-26 03:00:00', 300); // 00:00 local
    ($this->hydration)('2026-11-26 13:00:00', 200); // 10:00 local
    ($this->hydration)('2026-11-26 02:59:00', 900); // 25/11 23:59 local: other day

    $report = ($this->row)(($this->report)('?from=2026-11-26&to=2026-11-26')->assertOk());

    $daily = $this->actingAs($this->admin)
        ->getJson('/api/caregiver/hydrations/resident/'.$this->resident->id.'/daily-total?date=2026-11-26')
        ->assertOk()
        ->json('data.total_ml');

    $alert = collect($this->actingAs($this->admin)->getJson('/api/nutrition/dashboard')->assertOk()
        ->json('data.alerts.hydration_risk'))->firstWhere('resident_id', $this->resident->id);

    expect($report['hydration_ml_total'])->toBe(500)
        ->and($daily)->toBe(500)
        ->and($alert)->not->toBeNull()
        ->and($alert['total_ml_today'])->toBe(500);
});
