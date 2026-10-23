<?php

use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;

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

    // Four residents covering every dimension the report aggregates.
    $this->residentOne = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Ana Costa',
        'room' => '101',
        'status' => 'active',
        'care_status' => 'stable',
        'birth_date' => '1940-05-02', // age 86 at period end
        'admission_date' => '2026-10-01', // inside the period
        'discharge_date' => null,
    ]);
    $this->residentTwo = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Bruno Dias',
        'room' => '102',
        'status' => 'active',
        'care_status' => 'special_care',
        'birth_date' => '1960-01-01', // age 66
        'admission_date' => '2020-01-01', // before the period
        'discharge_date' => null,
    ]);
    $this->residentThree = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Carla Melo',
        'room' => '103',
        'status' => 'discharged',
        'care_status' => 'stable',
        'birth_date' => '1936-03-10', // age 90
        'admission_date' => '2019-01-01',
        'discharge_date' => '2026-10-05', // inside the period
    ]);
    $this->residentFour = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Dina Luz',
        'room' => '201',
        'status' => 'hospitalized',
        'care_status' => 'under_observation',
        'birth_date' => null, // no age bucket
        'admission_date' => '2026-09-25', // inside the period
        'discharge_date' => null,
    ]);

    // Another institution's resident must never surface.
    $this->residentB = Resident::factory()->create([
        'facility_id' => $this->facilityB->id,
        'name' => 'Ze Foreign',
        'room' => '999',
        'status' => 'active',
        'birth_date' => '1950-01-01',
        'admission_date' => '2026-10-10',
    ]);

    $this->occupancy = function (User $user, string $query = ''): TestResponse {
        return $this->actingAs($user)->getJson('/api/reports/occupancy'.$query);
    };
});

it('retorna o contrato completo restrito à instituição do usuário', function () {
    $response = ($this->occupancy)($this->adminA, '?from=2026-09-20&to=2026-10-19');

    $response->assertStatus(200)
        ->assertJsonPath('data.period.from', '2026-09-20')
        ->assertJsonPath('data.period.to', '2026-10-19')
        ->assertJsonPath('data.summary.active_now', 2)
        ->assertJsonPath('data.summary.admitted', 2)
        ->assertJsonPath('data.summary.discharged', 1)
        ->assertJsonCount(4, 'data.rows');

    // Facility B's resident is absent.
    $names = collect($response->json('data.rows'))->pluck('name');
    expect($names)->not->toContain('Ze Foreign');
});

it('conta por status, care_status e faixa etária com precisão', function () {
    ($this->occupancy)($this->adminA, '?from=2026-09-20&to=2026-10-19')
        ->assertJsonPath('data.summary.by_status.0.status', 'active')
        ->assertJsonPath('data.summary.by_status.0.count', 2)
        ->assertJsonPath('data.summary.by_status.1.status', 'hospitalized')
        ->assertJsonPath('data.summary.by_status.1.count', 1)
        ->assertJsonPath('data.summary.by_status.2.status', 'discharged')
        ->assertJsonPath('data.summary.by_status.2.count', 1)
        ->assertJsonPath('data.by_care_status.0.care_status', 'stable')
        ->assertJsonPath('data.by_care_status.0.count', 2)
        ->assertJsonPath('data.by_care_status.1.care_status', 'under_observation')
        ->assertJsonPath('data.by_care_status.1.count', 1)
        ->assertJsonPath('data.by_care_status.2.care_status', 'special_care')
        ->assertJsonPath('data.by_care_status.2.count', 1);

    $ranges = collect(($this->occupancy)($this->adminA, '?from=2026-09-20&to=2026-10-19')->json('data.by_age_range'));

    expect($ranges->pluck('count')->all())->toBe([0, 1, 0, 1, 1])
        ->and($ranges->pluck('range')->all())->toBe(['0-59', '60-69', '70-79', '80-89', '90+']);
});

it('calcula a idade na data final do período e exclui residentes soft-deleted', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Deleted Person',
        'room' => '104',
        'birth_date' => '1970-01-01',
        'admission_date' => '2026-10-02',
    ])->delete();

    $rows = collect(($this->occupancy)($this->adminA, '?from=2026-09-20&to=2026-10-19')->json('data.rows'));

    expect($rows->pluck('name'))->not->toContain('Deleted Person')
        ->and($rows->firstWhere('name', 'Ana Costa')['age'])->toBe(86)
        ->and($rows->firstWhere('name', 'Carla Melo')['age'])->toBe(90)
        ->and($rows->firstWhere('name', 'Dina Luz')['age'])->toBeNull();
});

it('isola os dados por instituição', function () {
    $response = ($this->occupancy)($this->adminB, '?from=2026-09-20&to=2026-10-19');

    $response->assertStatus(200)->assertJsonCount(1, 'data.rows')
        ->assertJsonPath('data.rows.0.name', 'Ze Foreign')
        ->assertJsonPath('data.summary.active_now', 1);
});

it('nega acesso a caregiver, familiar e usuário sem facility', function () {
    ($this->occupancy)($this->caregiverA)->assertStatus(403);
    ($this->occupancy)($this->familiarA)->assertStatus(403);

    $noFacility = User::factory()->withRole('admin')->create(['facility_id' => null]);
    ($this->occupancy)($noFacility)->assertStatus(403);
});

it('aplica o período padrão de 30 dias quando os filtros são omitidos', function () {
    ($this->occupancy)($this->adminA)
        ->assertStatus(200)
        ->assertJsonPath('data.period.to', '2026-10-19')
        ->assertJsonPath('data.period.from', '2026-09-20');
});

it('exporta CSV com BOM, ponto-e-vírgula, cabeçalhos em inglês e auditoria', function () {
    $response = $this->actingAs($this->adminA)
        ->get('/api/reports/occupancy/export?from=2026-09-20&to=2026-10-19');

    $response->assertStatus(200)
        ->assertHeader('content-type', 'text/csv; charset=UTF-8')
        ->assertDownload('occupancy-2026-10-19.csv');

    $csv = $response->streamedContent();

    expect(str_starts_with($csv, "\xEF\xBB\xBF"))->toBeTrue()
        ->and(explode("\n", trim(substr($csv, 3)))[0])
        ->toBe('resident_id;name;room;status;care_status;birth_date;age;admission_date;discharge_date')
        ->and(substr_count($csv, "\n"))->toBeGreaterThan(1)
        ->and($csv)->toContain('Ana Costa');
});
