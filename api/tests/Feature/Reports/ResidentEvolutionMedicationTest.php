<?php

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-24T15:00:00Z'));
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    $this->facility = Facility::factory()->create();
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->endpoint = '/api/reports/resident-evolution/medication';
    $this->getMedication = fn (array $params = []) => $this->getJson($this->endpoint.'?'.http_build_query($params + ['resident_id' => $this->resident->id]));

    $this->medication = fn (string $name, string $dosage) => Medication::factory()->create([
        'facility_id' => $this->facility->id,
        'name' => $name,
        'dosage' => $dosage,
    ]);
    $this->prescription = fn (Medication $medication, string $type = 'fixed') => Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $medication->id,
        'author_id' => $this->user->id,
        'frequency_type' => $type === 'sos' ? PrescriptionFrequencyType::Sos->value : PrescriptionFrequencyType::Fixed->value,
        'interval_hours' => $type === 'sos' ? null : 8,
        'first_dose_time' => $type === 'sos' ? null : '08:00',
        'frequency_times' => $type === 'sos' ? null : ['08:00', '16:00', '00:00'],
    ]);
    $this->schedule = fn (Prescription $prescription, Medication $medication, array $overrides = []) => MedicationSchedule::factory()->create(array_merge([
        'prescription_id' => $prescription->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $medication->id,
        'scheduled_at' => '2026-11-24 12:00:00',
        'status' => MedicationScheduleStatus::Pending,
        'administered_at' => null,
        'administered_by' => null,
        'notes' => null,
    ], $overrides));
});

it('counts fixed doses by status, excludes future pending from not_administered and includes overdue late', function () {
    $med = ($this->medication)('Losartana', '50 mg');
    $fixed = ($this->prescription)($med, 'fixed');

    ($this->schedule)($fixed, $med, ['status' => MedicationScheduleStatus::Administered, 'scheduled_at' => '2026-11-24 08:00:00', 'administered_at' => '2026-11-24 11:00:00', 'administered_by' => $this->user->id]);
    ($this->schedule)($fixed, $med, ['status' => MedicationScheduleStatus::Cancelled, 'notes' => 'Residente recusou', 'scheduled_at' => '2026-11-24 10:00:00']);
    ($this->schedule)($fixed, $med, ['status' => MedicationScheduleStatus::Pending, 'scheduled_at' => '2026-11-24 13:00:00']);
    ($this->schedule)($fixed, $med, ['status' => MedicationScheduleStatus::Late, 'scheduled_at' => '2026-11-24 09:00:00']);
    ($this->schedule)($fixed, $med, ['status' => MedicationScheduleStatus::Pending, 'scheduled_at' => '2026-11-24 18:00:00']);

    $this->actingAs($this->user);
    ($this->getMedication)(['from' => '2026-11-24', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.scheduled.administered', 1)
        ->assertJsonPath('data.scheduled.cancelled', 1)
        ->assertJsonPath('data.scheduled.not_administered', 2)
        ->assertJsonPath('data.scheduled.cancellations.0.reason', 'Residente recusou');
});

it('keeps sos doses out of scheduled counters and groups as_needed by medication using administered_at', function () {
    $fixedMed = ($this->medication)('Losartana', '50 mg');
    $fixed = ($this->prescription)($fixedMed, 'fixed');
    ($this->schedule)($fixed, $fixedMed, ['status' => MedicationScheduleStatus::Administered, 'administered_at' => '2026-11-24 08:00:00', 'administered_by' => $this->user->id]);

    $sosMed = ($this->medication)('Dipirona', '500 mg/ml');
    $sos = ($this->prescription)($sosMed, 'sos');
    foreach ([
        ['2026-11-23 08:00:00', '2026-11-24 08:00:00'],
        ['2026-11-23 12:00:00', '2026-11-24 12:00:00'],
        ['2026-11-23 18:00:00', '2026-11-24 18:00:00'],
    ] as [$scheduledAt, $at]) {
        ($this->schedule)($sos, $sosMed, [
            'status' => MedicationScheduleStatus::Administered,
            'scheduled_at' => $scheduledAt,
            'administered_at' => $at,
            'administered_by' => $this->user->id,
        ]);
    }
    $otherSosMed = ($this->medication)('Paracetamol', '750 mg');
    $otherSos = ($this->prescription)($otherSosMed, 'sos');
    ($this->schedule)($otherSos, $otherSosMed, [
        'status' => MedicationScheduleStatus::Administered,
        'scheduled_at' => '2026-11-24 01:00:00',
        'administered_at' => '2026-11-24 09:00:00',
        'administered_by' => $this->user->id,
    ]);
    ($this->schedule)($sos, $sosMed, [
        'status' => MedicationScheduleStatus::Administered,
        'scheduled_at' => '2026-11-24 12:00:00',
        'administered_at' => '2026-11-23 12:00:00',
        'administered_by' => $this->user->id,
    ]);

    $this->actingAs($this->user);
    ($this->getMedication)(['from' => '2026-11-24', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.scheduled.administered', 1)
        ->assertJsonPath('data.scheduled.cancelled', 0)
        ->assertJsonPath('data.scheduled.not_administered', 0)
        ->assertJsonPath('data.as_needed', [
            ['medication' => 'Dipirona 500 mg/ml', 'times' => 3],
            ['medication' => 'Paracetamol 750 mg', 'times' => 1],
        ]);
});

it('keeps doses of a prescription deleted after the period in the counters and in as_needed', function () {
    $fixedMed = ($this->medication)('Losartana', '50 mg');
    $fixed = ($this->prescription)($fixedMed, 'fixed');
    ($this->schedule)($fixed, $fixedMed, ['status' => MedicationScheduleStatus::Administered, 'administered_at' => '2026-11-24 12:00:00', 'administered_by' => $this->user->id]);
    ($this->schedule)($fixed, $fixedMed, ['scheduled_at' => '2026-11-24 13:00:00', 'status' => MedicationScheduleStatus::Cancelled, 'notes' => 'Residente recusou']);

    $sosMed = ($this->medication)('Dipirona', '500 mg/ml');
    $sos = ($this->prescription)($sosMed, 'sos');
    ($this->schedule)($sos, $sosMed, ['status' => MedicationScheduleStatus::Administered, 'administered_at' => '2026-11-24 10:00:00', 'administered_by' => $this->user->id]);

    $fixed->delete();
    $sos->delete();

    $this->actingAs($this->user);
    ($this->getMedication)(['from' => '2026-11-24', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.scheduled.administered', 1)
        ->assertJsonPath('data.scheduled.cancelled', 1)
        ->assertJsonPath('data.scheduled.cancellations.0.reason', 'Residente recusou')
        ->assertJsonPath('data.as_needed', [['medication' => 'Dipirona 500 mg/ml', 'times' => 1]]);
});

it('breaks as_needed ties by medication name', function () {
    foreach (['Paracetamol' => '750 mg', 'Dipirona' => '500 mg/ml'] as $name => $dosage) {
        $medication = ($this->medication)($name, $dosage);
        $prescription = ($this->prescription)($medication, 'sos');
        ($this->schedule)($prescription, $medication, ['status' => MedicationScheduleStatus::Administered, 'administered_at' => '2026-11-24 10:00:00', 'administered_by' => $this->user->id]);
    }

    $this->actingAs($this->user);
    ($this->getMedication)(['from' => '2026-11-24', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.as_needed', [
            ['medication' => 'Dipirona 500 mg/ml', 'times' => 1],
            ['medication' => 'Paracetamol 750 mg', 'times' => 1],
        ]);
});

it('lists up to 20 cancellations from most recent to oldest and keeps deleted medication names', function () {
    $med = ($this->medication)('Losartana', '50 mg');
    $fixed = ($this->prescription)($med, 'fixed');

    for ($i = 1; $i <= 21; $i++) {
        ($this->schedule)($fixed, $med, [
            'status' => MedicationScheduleStatus::Cancelled,
            'scheduled_at' => sprintf('2026-11-%02d 08:00:00', $i),
            'notes' => 'Motivo '.$i,
        ]);
    }
    $med->delete();

    $this->actingAs($this->user);
    $response = ($this->getMedication)(['from' => '2026-11-01', 'to' => '2026-11-30'])
        ->assertOk()
        ->assertJsonPath('data.scheduled.cancelled', 21)
        ->assertJsonCount(20, 'data.scheduled.cancellations');

    $response->assertJsonPath('data.scheduled.cancellations.0.scheduled_at', '2026-11-21T08:00:00.000000Z')
        ->assertJsonPath('data.scheduled.cancellations.0.medication', 'Losartana 50 mg')
        ->assertJsonPath('data.scheduled.cancellations.0.reason', 'Motivo 21')
        ->assertJsonPath('data.scheduled.cancellations.19.reason', 'Motivo 2');
});

it('audits medication reads and enforces facility isolation', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->user);
    ($this->getMedication)()->assertOk();
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === 'report.resident-evolution'
        && $event->modelId === null
        && $event->residentId === (string) $this->resident->id
        && $event->userId === (string) $this->user->id
        && $event->action === 'view');

    $foreign = Resident::factory()->for(Facility::factory())->create();
    $this->getJson($this->endpoint.'?resident_id='.$foreign->id)->assertUnprocessable();
});
