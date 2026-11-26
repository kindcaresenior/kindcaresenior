<?php

use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\VitalSign;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);

    $this->facility = Facility::factory()->create();
    $this->otherFacility = Facility::factory()->create();
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->otherResident = Resident::factory()->create(['facility_id' => $this->otherFacility->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->url = "/api/residents/{$this->resident->id}/vital-signs";
});

function vitalAt(Resident $resident, string $utc, array $extra = []): VitalSign
{
    return VitalSign::factory()->create(array_merge(['resident_id' => $resident->id, 'measured_at' => $utc], $extra));
}

it('lets admin, nurse and caregiver read and denies the other roles', function (string $role, int $status) {
    $user = User::factory()->withRole($role)->create(['facility_id' => $this->facility->id]);

    $this->actingAs($user)->getJson($this->url)->assertStatus($status);
    $this->actingAs($user)->getJson("{$this->url}/latest")->assertStatus($status);
})->with([
    ['admin', 200], ['nurse', 200], ['caregiver', 200],
    ['familiar', 403], ['kitchen', 403], ['nutritionist', 403],
]);

it('requires authentication', function () {
    $this->getJson($this->url)->assertUnauthorized();
});

it('isolates facilities in list and latest', function () {
    vitalAt($this->otherResident, '2026-05-01 12:00:00');
    vitalAt($this->resident, '2026-05-01 12:00:00');

    $this->actingAs($this->nurse)->getJson($this->url)->assertOk()->assertJsonCount(1, 'data');
    $this->getJson("/api/residents/{$this->otherResident->id}/vital-signs")->assertForbidden();
    $this->getJson("/api/residents/{$this->otherResident->id}/vital-signs/latest")->assertForbidden();
});

it('orders newest first with a stable tiebreak and paginates by 15', function () {
    $first = vitalAt($this->resident, '2026-05-01 12:00:00');
    $second = vitalAt($this->resident, '2026-05-01 12:00:00');
    $newest = vitalAt($this->resident, '2026-05-02 12:00:00');
    foreach (range(1, 14) as $i) {
        vitalAt($this->resident, '2026-04-01 12:00:00');
    }

    $page1 = $this->actingAs($this->nurse)->getJson($this->url)->assertOk();
    expect($page1->json('data'))->toHaveCount(15)
        ->and(array_slice(array_column($page1->json('data'), 'id'), 0, 3))->toBe([$newest->id, $second->id, $first->id])
        ->and($page1->json('meta.total'))->toBe(17);

    $this->getJson("{$this->url}?page=2")->assertJsonCount(2, 'data');
});

it('exposes the fields, numeric types and only id and name of the recorder', function () {
    vitalAt($this->resident, '2026-05-01 12:00:00', ['recorded_by' => $this->nurse->id, 'temperature' => 36.5, 'heart_rate' => 70]);

    $item = $this->actingAs($this->nurse)->getJson($this->url)->json('data.0');

    expect($item['temperature'])->toBeFloat()->toBe(36.5)
        ->and($item['heart_rate'])->toBeInt()
        ->and($item['measured_at'])->toBe('2026-05-01T12:00:00.000000Z')
        ->and($item['recorded_by'])->toBe(['id' => $this->nurse->id, 'name' => $this->nurse->name])
        ->and($item)->toHaveKeys(['nursing_note_id', 'systolic_pressure', 'diastolic_pressure', 'oxygen_saturation', 'respiratory_rate', 'blood_glucose']);
});

it('filters by from and to as days in the system time zone', function () {
    // Sao Paulo is UTC-3: local 2026-05-10 is [03:00Z, next 03:00Z).
    $before = vitalAt($this->resident, '2026-05-10 02:59:00');   // 09th 23:59 local
    $start = vitalAt($this->resident, '2026-05-10 03:00:00');    // 10th 00:00 local
    $late = vitalAt($this->resident, '2026-05-11 02:30:00');     // 10th 23:30 local
    $next = vitalAt($this->resident, '2026-05-11 03:00:00');     // 11th 00:00 local

    $ids = fn (string $query) => collect($this->actingAs($this->nurse)->getJson("{$this->url}?{$query}")->assertOk()->json('data'))->pluck('id')->all();

    expect($ids('from=2026-05-10&to=2026-05-10'))->toBe([$late->id, $start->id])
        ->and($ids('from=2026-05-10'))->toBe([$next->id, $late->id, $start->id])
        ->and($ids('to=2026-05-09'))->toBe([$before->id]);
});

it('handles a daylight saving transition day', function () {
    SystemSetting::where('key', 'default_timezone')->update(['value' => json_encode('America/New_York')]);
    // 2026-03-08 is a 23 hour day: [05:00Z, 04:00Z next day).
    $in = vitalAt($this->resident, '2026-03-09 03:30:00');  // 23:30 EDT on the 8th
    vitalAt($this->resident, '2026-03-09 04:00:00');        // 00:00 EDT on the 9th
    vitalAt($this->resident, '2026-03-08 04:59:00');        // 23:59 EST on the 7th

    $this->actingAs($this->nurse)->getJson("{$this->url}?from=2026-03-08&to=2026-03-08")
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $in->id);
});

it('validates from and to', function () {
    $this->actingAs($this->nurse)->getJson("{$this->url}?from=10/05/2026")->assertStatus(422)->assertJsonValidationErrors('from');
    $this->getJson("{$this->url}?from=2026-05-10&to=2026-05-09")->assertStatus(422)->assertJsonValidationErrors('to');
});

it('returns the latest measurement as a single snapshot or null', function () {
    $this->actingAs($this->nurse)->getJson("{$this->url}/latest")->assertOk()->assertExactJson(['data' => null]);

    vitalAt($this->resident, '2026-05-01 12:00:00', ['heart_rate' => 60]);
    $latest = vitalAt($this->resident, '2026-05-02 12:00:00', ['heart_rate' => null, 'temperature' => 37.0]);
    VitalSign::factory()->create(['resident_id' => $this->resident->id, 'measured_at' => '2026-05-03 12:00:00'])->delete();

    $this->getJson("{$this->url}/latest")->assertOk()
        ->assertJsonPath('data.id', $latest->id)
        ->assertJsonPath('data.heart_rate', null)
        ->assertJsonPath('data.temperature', 37);
});

it('dispatches RecordAccessed on both reads', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->nurse)->getJson($this->url)->assertOk();
    $this->getJson("{$this->url}/latest")->assertOk();

    Event::assertDispatchedTimes(RecordAccessed::class, 2);
    Event::assertDispatched(RecordAccessed::class, fn ($e) => $e->modelClass === VitalSign::class
        && $e->modelId === null && $e->residentId === (string) $this->resident->id
        && $e->userId === (string) $this->nurse->id && $e->action === 'view');
});
