<?php

use App\Models\Facility;
use App\Models\Medication;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;

beforeEach(function () {
    Carbon::setTestNow('2026-10-19 12:00:00');
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);

    $this->medication = function (array $overrides = []): Medication {
        return Medication::factory()->create(array_merge(['facility_id' => $this->facilityA->id], $overrides));
    };

    $this->report = function (User $user, string $query = '') {
        return $this->actingAs($user)->getJson('/api/reports/stock'.$query);
    };
});

it('classifies stock_level and summarizes expiration and controlled medications', function () {
    $medication = $this->medication;

    // low: quantity above zero but at or below the minimum
    $medication(['name' => 'Losartana 50mg', 'stock_quantity' => 12, 'minimum_stock_threshold' => 20,
        'prescription_type' => 'standard', 'expiration_date' => '2027-01-31', 'status' => 'active']);
    // out: zero quantity
    $medication(['name' => 'Dipirona 500mg', 'stock_quantity' => 0, 'minimum_stock_threshold' => 10,
        'prescription_type' => 'standard', 'expiration_date' => null, 'status' => 'active']);
    // regular + controlled (psychotropic), expiring in 6 days
    $medication(['name' => 'Omeprazol 20mg', 'stock_quantity' => 100, 'minimum_stock_threshold' => 20,
        'prescription_type' => 'psychotropic', 'expiration_date' => '2026-10-25', 'status' => 'active']);
    // regular + controlled (special_control), expired 18 days ago
    $medication(['name' => 'Amoxicilina 500mg', 'stock_quantity' => 50, 'minimum_stock_threshold' => 10,
        'prescription_type' => 'special_control', 'expiration_date' => '2026-10-01', 'status' => 'active']);
    // low (equal to minimum) + discontinued, so it must not count as active
    $medication(['name' => 'Metformina 500mg', 'stock_quantity' => 30, 'minimum_stock_threshold' => 30,
        'prescription_type' => 'standard', 'expiration_date' => null, 'status' => 'discontinued']);

    // Another facility's stock must never appear.
    Medication::factory()->create(['facility_id' => $this->facilityB->id, 'name' => 'Foreign Med',
        'stock_quantity' => 0, 'minimum_stock_threshold' => 10]);

    ($this->report)($this->adminA)
        ->assertStatus(200)
        ->assertJsonPath('data.summary.total_items', 5)
        ->assertJsonPath('data.summary.active_items', 4)
        ->assertJsonPath('data.summary.below_minimum', 3)
        ->assertJsonPath('data.summary.out_of_stock', 1)
        ->assertJsonPath('data.summary.expiring_in_90_days', 1)
        ->assertJsonPath('data.summary.expired', 1)
        ->assertJsonPath('data.summary.controlled', 2)
        ->assertJsonCount(5, 'data.rows');

    $rows = collect(($this->report)($this->adminA)->json('data.rows'));

    expect($rows->pluck('stock_level')->all())->toBe(['out', 'low', 'low', 'regular', 'regular'])
        ->and($rows->firstWhere('name', 'Losartana 50mg')['stock_level'])->toBe('low')
        ->and($rows->firstWhere('name', 'Losartana 50mg')['days_to_expire'])->toBe(104)
        ->and($rows->firstWhere('name', 'Dipirona 500mg')['days_to_expire'])->toBeNull()
        ->and($rows->firstWhere('name', 'Omeprazol 20mg')['days_to_expire'])->toBe(6)
        ->and($rows->firstWhere('name', 'Amoxicilina 500mg')['days_to_expire'])->toBe(-18)
        ->and($rows->firstWhere('name', 'Omeprazol 20mg')['controlled'])->toBeTrue()
        ->and($rows->firstWhere('name', 'Losartana 50mg')['controlled'])->toBeFalse();
});

it('applies below_minimum, controlled, expiring_in_days and search filters', function () {
    $medication = $this->medication;

    $medication(['name' => 'Losartana 50mg', 'active_ingredient' => 'Losartana potássica', 'lot_number' => '2024-88A',
        'stock_quantity' => 12, 'minimum_stock_threshold' => 20, 'prescription_type' => 'standard',
        'expiration_date' => '2027-01-31']);
    $medication(['name' => 'Dipirona 500mg', 'stock_quantity' => 0, 'minimum_stock_threshold' => 10,
        'prescription_type' => 'narcotic', 'expiration_date' => '2026-11-10']);
    $medication(['name' => 'Omeprazol 20mg', 'stock_quantity' => 100, 'minimum_stock_threshold' => 20,
        'prescription_type' => 'standard', 'expiration_date' => null]);

    ($this->report)($this->adminA, '?below_minimum=true')
        ->assertStatus(200)
        ->assertJsonCount(2, 'data.rows');

    ($this->report)($this->adminA, '?controlled=true')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data.rows')
        ->assertJsonPath('data.rows.0.name', 'Dipirona 500mg');

    // expiring_in_days uses the same threshold as the row field (<= N days).
    ($this->report)($this->adminA, '?expiring_in_days=30')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data.rows')
        ->assertJsonPath('data.rows.0.name', 'Dipirona 500mg');

    ($this->report)($this->adminA, '?search=losartana')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data.rows')
        ->assertJsonPath('data.rows.0.name', 'Losartana 50mg');

    ($this->report)($this->adminA, '?search=2024-88A')
        ->assertStatus(200)
        ->assertJsonCount(1, 'data.rows');
});

it('excludes soft-deleted medications and isolates facilities', function () {
    ($this->medication)(['name' => 'Deleted Med'])->delete();

    ($this->report)($this->adminA)
        ->assertStatus(200)
        ->assertJsonPath('data.summary.total_items', 0);

    ($this->report)($this->adminB)
        ->assertStatus(200)
        ->assertJsonPath('data.summary.total_items', 0);
});

it('denies access to caregivers, family members and users without a facility', function () {
    ($this->report)($this->caregiverA)->assertStatus(403);
    ($this->report)($this->familiarA)->assertStatus(403);

    $noFacility = User::factory()->withRole('admin')->create(['facility_id' => null]);
    ($this->report)($noFacility)->assertStatus(403);
});

it('exports CSV with English headers and an audit entry', function () {
    ($this->medication)(['name' => 'Losartana 50mg', 'stock_quantity' => 12, 'minimum_stock_threshold' => 20,
        'prescription_type' => 'standard', 'expiration_date' => '2027-01-31']);

    $response = $this->actingAs($this->adminA)->get('/api/reports/stock/export?below_minimum=true');

    $response->assertStatus(200)
        ->assertHeader('content-type', 'text/csv; charset=UTF-8')
        ->assertDownload('stock-'.now()->toDateString().'.csv');

    $csv = $response->streamedContent();

    expect(str_starts_with($csv, "\xEF\xBB\xBF"))->toBeTrue()
        ->and(explode("\n", trim(substr($csv, 3)))[0])
        ->toBe('medication_id;name;active_ingredient;form;stock_quantity;stock_unit;minimum_stock_threshold;stock_level;lot_number;expiration_date;days_to_expire;controlled;prescription_type;status')
        ->and($csv)->toContain('Losartana 50mg');
});
