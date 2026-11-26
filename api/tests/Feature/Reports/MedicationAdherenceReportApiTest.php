<?php

use App\Enums\MedicationScheduleStatus;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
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
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '101']);
    $this->residentA2 = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '102']);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id, 'room' => '201']);

    $this->medication = Medication::factory()->create(['facility_id' => $this->facilityA->id]);

    $this->schedule = function (Resident $resident, MedicationScheduleStatus $status, array $overrides = []): MedicationSchedule {
        return MedicationSchedule::create(array_merge([
            'prescription_id' => Prescription::factory()->create([
                'resident_id' => $resident->id,
                'medication_id' => $this->medication->id,
                'author_id' => $this->adminA->id,
            ])->id,
            'resident_id' => $resident->id,
            'medication_id' => $this->medication->id,
            'scheduled_at' => Carbon::parse('2026-10-10 08:00:00'),
            'status' => $status,
            'administered_at' => null,
            'administered_by' => null,
        ], $overrides));
    };

    $this->report = function (User $user, string $query = '') {
        return $this->actingAs($user)->getJson('/api/reports/medication-adherence'.$query);
    };
});

it('calculates totals and adherence rate ignoring cancelled items in the denominator', function () {
    $schedule = $this->schedule;

    // residentA: 2 administered, 1 late, 1 pending, 1 cancelled => rate 2/(5-1)*100 = 50
    $schedule($this->residentA, MedicationScheduleStatus::Administered, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    $schedule($this->residentA, MedicationScheduleStatus::Administered, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    $schedule($this->residentA, MedicationScheduleStatus::Late, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    $schedule($this->residentA, MedicationScheduleStatus::Pending);
    $schedule($this->residentA, MedicationScheduleStatus::Cancelled);

    // residentA2: 1 administered, 1 pending => rate 1/2*100 = 50
    $schedule($this->residentA2, MedicationScheduleStatus::Administered, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    $schedule($this->residentA2, MedicationScheduleStatus::Pending);

    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-31')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.scheduled', 7)
        ->assertJsonPath('data.summary.administered', 3)
        ->assertJsonPath('data.summary.late', 1)
        ->assertJsonPath('data.summary.pending', 2)
        ->assertJsonPath('data.summary.cancelled', 1)
        ->assertJsonPath('data.summary.adherence_rate', 50)
        ->assertJsonCount(2, 'data.by_resident')
        ->assertJsonCount(1, 'data.by_caregiver')
        ->assertJsonPath('data.by_caregiver.0.name', $this->nurseA->name)
        ->assertJsonPath('data.by_caregiver.0.administered', 3)
        ->assertJsonPath('data.by_caregiver.0.late', 1);
});

it('returns a null rate when the whole denominator is cancelled', function () {
    ($this->schedule)($this->residentA, MedicationScheduleStatus::Cancelled);

    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-31')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.scheduled', 1)
        ->assertJsonPath('data.summary.cancelled', 1)
        ->assertJsonPath('data.summary.adherence_rate', null);
});

it('filters by resident and status[], reflecting in the totals', function () {
    $schedule = $this->schedule;

    $schedule($this->residentA, MedicationScheduleStatus::Administered, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    $schedule($this->residentA, MedicationScheduleStatus::Cancelled);
    $schedule($this->residentA2, MedicationScheduleStatus::Pending);

    // resident_id filter
    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-31&resident_id='.$this->residentA->id)
        ->assertStatus(200)
        ->assertJsonPath('data.summary.scheduled', 2)
        ->assertJsonCount(1, 'data.by_resident');

    // status[] filter narrows both numerator and denominator
    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-31&status[]=administered')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.scheduled', 1)
        ->assertJsonPath('data.summary.administered', 1)
        ->assertJsonPath('data.summary.cancelled', 0)
        ->assertJsonPath('data.summary.adherence_rate', 100);
});

it('ignores schedules outside the period and isolates per facility via the resident', function () {
    $schedule = $this->schedule;

    $schedule($this->residentA, MedicationScheduleStatus::Administered, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    // Outside the requested window.
    $schedule($this->residentA, MedicationScheduleStatus::Administered, ['scheduled_at' => Carbon::parse('2026-09-01 08:00:00')]);
    // Another facility's resident (same tables, different facility_id).
    $schedule($this->residentB, MedicationScheduleStatus::Administered);

    ($this->report)($this->adminA, '?from=2026-10-01&to=2026-10-31')
        ->assertStatus(200)
        ->assertJsonPath('data.summary.scheduled', 1)
        ->assertJsonCount(1, 'data.by_resident')
        ->assertJsonPath('data.by_resident.0.resident_id', $this->residentA->id);
});

it('denies access to caregiver, familiar and users without a facility', function () {
    ($this->report)($this->caregiverA)->assertStatus(403);
    ($this->report)($this->familiarA)->assertStatus(403);

    $noFacility = User::factory()->withRole('admin')->create(['facility_id' => null]);
    ($this->report)($noFacility)->assertStatus(403);
});

it('exports CSV with the same filter and export audit', function () {
    $schedule = $this->schedule;

    $schedule($this->residentA, MedicationScheduleStatus::Administered, ['administered_by' => $this->nurseA->id, 'administered_at' => now()]);
    $schedule($this->residentA2, MedicationScheduleStatus::Pending);

    $response = $this->actingAs($this->adminA)
        ->get('/api/reports/medication-adherence/export?from=2026-10-01&to=2026-10-31&status[]=administered');

    $response->assertStatus(200)
        ->assertHeader('content-type', 'text/csv; charset=UTF-8')
        ->assertDownload('medication-adherence-2026-10-31.csv');

    $csv = $response->streamedContent();

    expect(str_starts_with($csv, "\xEF\xBB\xBF"))->toBeTrue()
        ->and(explode("\n", trim(substr($csv, 3)))[0])
        ->toBe('resident_id;resident_name;room;scheduled;administered;late;pending;cancelled;adherence_rate')
        ->and($csv)->toContain((string) $this->residentA->id);
});
