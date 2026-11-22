<?php

use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;

beforeEach(function () {
    Carbon::setTestNow('2026-10-19 12:00:00');
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->get = function (string $path, string $query = '') {
        return $this->actingAs($this->adminA)->getJson($path.$query);
    };
});

it('rejects dates outside the ISO format with 422', function () {
    foreach (['?from=19-10-2026&to=2026-10-19', '?from=2026-10-01&to=2026/10/19'] as $query) {
        foreach (['occupancy', 'medication-adherence', 'stock', 'nutrition'] as $report) {
            ($this->get)('/api/reports/'.$report, $query)->assertStatus(422);
        }
    }
});

it('rejects a to earlier than from with 422', function () {
    ($this->get)('/api/reports/occupancy', '?from=2026-10-19&to=2026-10-01')->assertStatus(422)
        ->assertJsonValidationErrors(['to']);
});

it('rejects a range longer than 366 days with 422', function () {
    // 2025-10-18 -> 2026-10-19 is exactly 366 days: still accepted.
    ($this->get)('/api/reports/occupancy', '?from=2025-10-18&to=2026-10-19')
        ->assertStatus(200);

    // One day wider crosses the cap.
    ($this->get)('/api/reports/occupancy', '?from=2025-10-17&to=2026-10-19')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['to']);
});

it('rejects a resident_id from another facility with 422', function () {
    ($this->get)('/api/reports/medication-adherence', '?resident_id='.$this->residentB->id)
        ->assertStatus(422)
        ->assertJsonValidationErrors(['resident_id']);

    // A resident from the caller's own facility is accepted.
    ($this->get)('/api/reports/medication-adherence', '?resident_id='.$this->residentA->id)
        ->assertStatus(200);
});

it('rejects status, diet_type and meal_type outside the enum with 422', function () {
    ($this->get)('/api/reports/medication-adherence', '?status[]=not_a_status')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['status.0']);

    ($this->get)('/api/reports/nutrition', '?diet_type=keto')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['diet_type']);

    ($this->get)('/api/reports/nutrition', '?meal_type=brunch')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['meal_type']);
});

it('accepts valid stock filters and applies the default period', function () {
    ($this->get)('/api/reports/stock', '?below_minimum=true&expiring_in_days=30&controlled=false&search=losartana')
        ->assertStatus(200);

    // from/to default to the last 30 days when omitted.
    ($this->get)('/api/reports/stock')
        ->assertStatus(200);

    ($this->get)('/api/reports/stock', '?expiring_in_days=0')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['expiring_in_days']);

    ($this->get)('/api/reports/stock', '?expiring_in_days=400')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['expiring_in_days']);
});

it('requires authentication for every report endpoint', function () {
    foreach ([
        '/api/reports/occupancy',
        '/api/reports/occupancy/export',
        '/api/reports/medication-adherence',
        '/api/reports/medication-adherence/export',
        '/api/reports/stock',
        '/api/reports/stock/export',
        '/api/reports/nutrition',
        '/api/reports/nutrition/export',
    ] as $path) {
        $this->getJson($path)->assertStatus(401);
    }
});
