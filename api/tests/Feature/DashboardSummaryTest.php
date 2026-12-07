<?php

use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    // 2026-11-23 12:00 in Sao Paulo
    $this->travelTo(Carbon::parse('2026-11-23 15:00:00', 'UTC'));

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();
    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'status' => 'active', 'birth_date' => '1940-03-10']);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id, 'status' => 'active']);

    $this->dose = function (Resident $resident, string $status, string $utc) {
        $medication = Medication::factory()->create(['facility_id' => $resident->facility_id]);
        $prescription = Prescription::factory()->create(['resident_id' => $resident->id, 'medication_id' => $medication->id]);

        return MedicationSchedule::factory()->create([
            'prescription_id' => $prescription->id,
            'resident_id' => $resident->id,
            'medication_id' => $medication->id,
            'status' => $status,
            'scheduled_at' => Carbon::parse($utc, 'UTC'),
        ]);
    };
});

it('counts the facility doses of the local day by status', function () {
    ($this->dose)($this->residentA, 'pending', '2026-11-23 20:00:00');
    ($this->dose)($this->residentA, 'pending', '2026-11-23 23:00:00');
    ($this->dose)($this->residentA, 'late', '2026-11-23 13:00:00');
    ($this->dose)($this->residentA, 'administered', '2026-11-23 12:00:00');
    ($this->dose)($this->residentA, 'cancelled', '2026-11-23 12:30:00');

    $this->actingAs($this->adminA)->getJson('/api/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.date', '2026-11-23')
        ->assertJsonPath('data.pending_doses', 2)
        ->assertJsonPath('data.late_doses', 1)
        ->assertJsonPath('data.administered_doses', 1);
});

it('uses the local day, not the UTC day, for the dose window', function () {
    // 2026-11-24 01:30Z is 22:30 on the 23rd in Sao Paulo: still today.
    ($this->dose)($this->residentA, 'pending', '2026-11-24 01:30:00');
    // 2026-11-23 02:30Z is 23:30 on the 22nd: yesterday.
    ($this->dose)($this->residentA, 'late', '2026-11-23 02:30:00');
    // 2026-11-24 03:30Z is 00:30 on the 24th: tomorrow.
    ($this->dose)($this->residentA, 'pending', '2026-11-24 03:30:00');

    $this->actingAs($this->adminA)->getJson('/api/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.pending_doses', 1)
        ->assertJsonPath('data.late_doses', 0);
});

it('does not count doses of another facility', function () {
    ($this->dose)($this->residentB, 'late', '2026-11-23 13:00:00');
    Medication::factory()->create(['facility_id' => $this->facilityB->id, 'stock_quantity' => 1, 'minimum_stock_threshold' => 10, 'status' => 'active']);
    Resident::factory()->create(['facility_id' => $this->facilityB->id, 'status' => 'active', 'birth_date' => '1940-11-23']);

    $this->actingAs($this->adminA)->getJson('/api/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.late_doses', 0)
        ->assertJsonPath('data.low_stock_medications', 0)
        ->assertJsonPath('data.birthdays_today', 0);
});

it('counts only active medications at or below the minimum stock', function () {
    Medication::factory()->create(['facility_id' => $this->facilityA->id, 'stock_quantity' => 5, 'minimum_stock_threshold' => 10, 'status' => 'active']);
    Medication::factory()->create(['facility_id' => $this->facilityA->id, 'stock_quantity' => 10, 'minimum_stock_threshold' => 10, 'status' => 'active']);
    Medication::factory()->create(['facility_id' => $this->facilityA->id, 'stock_quantity' => 50, 'minimum_stock_threshold' => 10, 'status' => 'active']);
    Medication::factory()->create(['facility_id' => $this->facilityA->id, 'stock_quantity' => 0, 'minimum_stock_threshold' => 10, 'status' => 'discontinued']);

    $this->actingAs($this->adminA)->getJson('/api/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.low_stock_medications', 2);
});

it('counts active residents with a birthday on the local day', function () {
    Resident::factory()->create(['facility_id' => $this->facilityA->id, 'status' => 'active', 'birth_date' => '1938-11-23']);
    Resident::factory()->create(['facility_id' => $this->facilityA->id, 'status' => 'hospitalized', 'birth_date' => '1939-11-23']);
    Resident::factory()->create(['facility_id' => $this->facilityA->id, 'status' => 'active', 'birth_date' => '1940-11-24']);

    $this->actingAs($this->adminA)->getJson('/api/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.birthdays_today', 1);
});

it('allows admin, nurse and caregiver and refuses the other roles', function () {
    foreach (['admin', 'nurse', 'caregiver'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
        $this->actingAs($user)->getJson('/api/dashboard/summary')->assertOk();
    }

    foreach (['familiar', 'doctor', 'nutritionist', 'kitchen'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->facilityA->id]);
        $this->actingAs($user)->getJson('/api/dashboard/summary')
            ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    }
});

it('requires authentication', function () {
    $this->getJson('/api/dashboard/summary')->assertUnauthorized();
});
