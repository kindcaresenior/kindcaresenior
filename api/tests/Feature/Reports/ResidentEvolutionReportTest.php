<?php

use App\Enums\AnthropometricStatus;
use App\Enums\UserRole;
use App\Events\RecordAccessed;
use App\Models\Allergy;
use App\Models\Facility;
use App\Models\HealthRecord;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\VitalSign;
use App\Models\Wing;
use Carbon\CarbonImmutable;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-25T01:15:00Z'));
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    $this->facility = Facility::factory()->create();
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->endpoint = '/api/reports/resident-evolution/overview';
    $this->getOverview = fn (array $params = []) => $this->getJson($this->endpoint.'?'.http_build_query($params + ['resident_id' => $this->resident->id]));
    $this->createWeight = function (string $date, float $weight, bool $invalid = false) {
        $record = $this->resident->anthropometricMeasurements()->create([
            'measured_at' => $date,
            'weight_kg' => $weight,
            'height_cm' => 160,
            'bmi' => round($weight / 1.6 ** 2, 1),
            'is_estimated' => true,
            'recorded_by' => $this->user->id,
        ]);
        if ($invalid) {
            $record->forceFill([
                'status' => AnthropometricStatus::EnteredInError,
                'invalidated_by' => $this->user->id,
                'invalidated_at' => now(),
                'invalidation_reason' => 'Incorrect measurement',
            ])->save();
        }

        return $record;
    };
});

it('defaults to thirty inclusive calendar days ending today in the system timezone', function () {
    $this->actingAs($this->user);
    ($this->getOverview)()->assertOk()->assertJsonPath('data.period', [
        'from' => '2026-10-26', 'to' => '2026-11-24', 'timezone' => 'America/Sao_Paulo', 'days' => 30,
    ])->assertJsonPath('data.summary', [
        'notes' => ['total' => 0, 'per_day' => 0],
        'blood_pressure' => null,
        'blood_glucose' => null,
        'oxygen_saturation' => null,
        'weight' => ['current' => null, 'change' => null],
    ]);

    ($this->getOverview)(['to' => '2026-11-20'])->assertOk()
        ->assertJsonPath('data.period.from', '2026-10-22')
        ->assertJsonPath('data.period.days', 30);
});

it('accepts ninety days and rejects invalid dates or an oversized range', function () {
    $this->actingAs($this->user);
    ($this->getOverview)(['from' => '2026-08-27', 'to' => '2026-11-24'])->assertOk()
        ->assertJsonPath('data.period.days', 90);
    ($this->getOverview)(['from' => '2026-08-26', 'to' => '2026-11-24'])->assertUnprocessable()
        ->assertJsonPath('errors.to.0', 'The date range cannot exceed 90 days.');
    ($this->getOverview)(['from' => '2026-11-25', 'to' => '2026-11-24'])->assertUnprocessable()
        ->assertJsonValidationErrors('to');
    ($this->getOverview)(['to' => '2026-02-30'])->assertUnprocessable()->assertJsonValidationErrors('to');
    ($this->getOverview)(['from' => '24/11/2026'])->assertUnprocessable()->assertJsonValidationErrors('from');
});

it('returns the selected resident identification, active diagnoses and allergy severities', function () {
    $wing = Wing::factory()->create(['facility_id' => $this->facility->id, 'name' => 'Ala Sul']);
    $this->resident->update([
        'birth_date' => '1939-11-25',
        'name' => 'Ana Souza',
        'room' => '308-A',
        'wing_id' => $wing->id,
        'care_status' => 'stable',
        'photo_url' => '/images/avatar/profile.png',
        'emergency_contact_name' => 'Maria Souza',
        'emergency_contact_phone' => '(11) 99876-5432',
    ]);
    $diagnoses = HealthRecord::factory()->for($this->resident)->for($this->user, 'author');
    $active = $diagnoses->create(['condition' => 'Hipertensão', 'status' => 'active']);
    $monitoring = $diagnoses->create(['condition' => 'Asma', 'status' => 'in_monitoring']);
    $diagnoses->create(['status' => 'resolved']);
    $diagnoses->create(['category' => 'exam', 'status' => 'active']);
    $diagnoses->create(['status' => 'active'])->delete();
    $otherResident = Resident::factory()->for($this->facility)->create();
    HealthRecord::factory()->for($otherResident)->for($this->user, 'author')->create(['status' => 'active']);
    $allergy = Allergy::factory()->create(['name' => 'Dipirona']);
    $this->resident->allergies()->attach($allergy, ['severity' => 'severe', 'notes' => 'Confidential']);
    $otherResident->allergies()->attach(Allergy::factory()->create(), ['severity' => 'mild']);

    $this->actingAs($this->user);
    ($this->getOverview)()->assertOk()->assertJsonPath('data.resident', [
        'id' => $this->resident->id,
        'name' => 'Ana Souza',
        'birth_date' => '1939-11-25',
        'age' => 86,
        'room' => '308-A',
        'wing' => ['id' => $wing->id, 'name' => 'Ala Sul'],
        'care_status' => 'stable',
        'photo_url' => '/images/avatar/profile.png',
        'emergency_contact' => ['name' => 'Maria Souza', 'phone' => '(11) 99876-5432'],
        'diagnoses' => [
            ['id' => $active->id, 'condition' => 'Hipertensão', 'status' => 'active'],
            ['id' => $monitoring->id, 'condition' => 'Asma', 'status' => 'in_monitoring'],
        ],
        'allergies' => [
            ['id' => $allergy->id, 'name' => 'Dipirona', 'severity' => 'severe'],
        ],
    ]);

    $this->resident->update(['emergency_contact_name' => ' ', 'emergency_contact_phone' => null]);
    ($this->getOverview)()->assertOk()->assertJsonPath('data.resident.emergency_contact', null);
});

it('matches the nursing report residents and half-open local date boundaries', function () {
    $notes = NursingNote::factory()->for($this->resident)->for($this->user, 'author');
    $notes->create(['recorded_at' => '2026-11-23 02:59:59']);
    $notes->create(['recorded_at' => '2026-11-23 03:00:00']);
    $notes->create(['recorded_at' => '2026-11-24 18:00:00']);
    $notes->create([
        'recorded_at' => '2026-11-25 01:00:00',
        'note' => "[SINAIS_VITAIS]\nPA: 145/90\n[/SINAIS_VITAIS]",
    ]);
    $notes->create(['recorded_at' => '2026-11-25 03:00:00']);
    $notes->create(['recorded_at' => '2026-11-25 02:59:59'])->delete();
    NursingNote::factory()->for(Resident::factory()->for($this->facility))->for($this->user, 'author')
        ->create(['recorded_at' => '2026-11-24 18:00:00']);

    $this->actingAs($this->user);
    $dates = ['from' => '2026-11-23', 'to' => '2026-11-24'];
    ($this->getOverview)($dates)->assertOk()->assertJsonPath('data.summary.notes', ['total' => 3, 'per_day' => 1.5])
        ->assertJsonPath('data.summary.blood_pressure', null);
    $this->getJson('/api/reports/nursing-evolutions?'.http_build_query($dates + ['resident_id' => $this->resident->id]))
        ->assertOk()->assertJsonPath('data.summary.total_notes', 3);
});

it('counts the local calendar day across a daylight saving change', function () {
    SystemSetting::where('key', 'default_timezone')->update(['value' => 'America/New_York']);
    $notes = NursingNote::factory()->for($this->resident)->for($this->user, 'author');
    $notes->create(['recorded_at' => '2026-03-08 04:59:59']);
    $notes->create(['recorded_at' => '2026-03-08 05:00:00']);
    $notes->create(['recorded_at' => '2026-03-09 03:59:59']);
    $notes->create(['recorded_at' => '2026-03-09 04:00:00']);

    $this->actingAs($this->user);
    ($this->getOverview)(['from' => '2026-03-08', 'to' => '2026-03-08'])->assertOk()
        ->assertJsonPath('data.period.days', 1)->assertJsonPath('data.summary.notes', ['total' => 2, 'per_day' => 2]);
});

it('aggregates available structured values and resolves the pressure peak ties', function () {
    $vitals = VitalSign::factory()->for($this->resident);
    foreach ([
        ['2026-11-24 03:00:00', 145, 95, 100, 96],
        ['2026-11-24 12:00:00', 145, 95, 101, null],
        ['2026-11-25 01:00:00', 145, 90, 150, 99],
        ['2026-11-24 18:00:00', 120, null, null, null],
        ['2026-11-24 21:00:00', null, 81, null, null],
    ] as [$date, $systolic, $diastolic, $glucose, $oxygen]) {
        $vitals->create([
            'measured_at' => $date, 'systolic_pressure' => $systolic, 'diastolic_pressure' => $diastolic,
            'blood_glucose' => $glucose, 'oxygen_saturation' => $oxygen,
        ]);
    }
    $excluded = ['systolic_pressure' => 200, 'diastolic_pressure' => 110, 'blood_glucose' => 275, 'oxygen_saturation' => 88];
    $vitals->create(['measured_at' => '2026-11-25 02:59:59'] + $excluded)->delete();
    $vitals->create(['measured_at' => '2026-11-25 03:00:00'] + $excluded);
    VitalSign::factory()->for(Resident::factory()->for($this->facility))->create(['measured_at' => '2026-11-24 12:00:00'] + $excluded);

    $this->actingAs($this->user);
    ($this->getOverview)(['from' => '2026-11-24', 'to' => '2026-11-24'])->assertOk()
        ->assertJsonPath('data.summary.blood_pressure', [
            'avg_systolic' => 139, 'avg_diastolic' => 90,
            'peak' => ['systolic' => 145, 'diastolic' => 95, 'measured_at' => '2026-11-24T12:00:00.000000Z'],
        ])
        ->assertJsonPath('data.summary.blood_glucose', ['avg' => 117, 'min' => 100, 'max' => 150])
        ->assertJsonPath('data.summary.oxygen_saturation', ['avg' => 98, 'min' => 96]);
});

it('returns null for signals without values without substituting zeroes', function () {
    VitalSign::factory()->for($this->resident)->create([
        'measured_at' => '2026-11-24 12:00:00',
        'systolic_pressure' => null, 'diastolic_pressure' => 81, 'blood_glucose' => null, 'oxygen_saturation' => null,
    ]);
    $this->actingAs($this->user);
    ($this->getOverview)()->assertOk()
        ->assertJsonPath('data.summary.blood_pressure', ['avg_systolic' => null, 'avg_diastolic' => 81, 'peak' => null])
        ->assertJsonPath('data.summary.blood_glucose', null)->assertJsonPath('data.summary.oxygen_saturation', null);
});

it('compares the first and last valid weighings in the period', function () {
    ($this->createWeight)('2026-11-20 02:59:59', 90);
    ($this->createWeight)('2026-11-20 03:00:00', 60);
    ($this->createWeight)('2026-11-22 12:00:00', 63);
    ($this->createWeight)('2026-11-25 01:00:00', 58.8);
    ($this->createWeight)('2026-11-25 02:59:59', 95, true);
    ($this->createWeight)('2026-11-25 03:00:00', 64);

    $this->actingAs($this->user);
    ($this->getOverview)(['from' => '2026-11-20', 'to' => '2026-11-24'])->assertOk()
        ->assertJsonPath('data.summary.weight', [
            'current' => ['weight_kg' => 58.8, 'bmi' => 23, 'is_estimated' => true, 'measured_at' => '2026-11-25T01:00:00.000000Z'],
            'change' => ['weight_kg' => -1.2, 'percent' => -2, 'days' => 4],
        ]);
});

it('compares a single weighing with the most recent valid prior weighing', function () {
    ($this->createWeight)('2026-11-18 12:00:00', 55);
    ($this->createWeight)('2026-11-20 02:59:58', 60);
    ($this->createWeight)('2026-11-20 02:59:59', 69, true);
    ($this->createWeight)('2026-11-20 03:00:00', 63);
    ($this->createWeight)('2026-11-24 12:00:00', 80, true);

    $this->actingAs($this->user);
    ($this->getOverview)(['from' => '2026-11-20', 'to' => '2026-11-24'])->assertOk()
        ->assertJsonPath('data.summary.weight.current.weight_kg', 63)
        ->assertJsonPath('data.summary.weight.change', ['weight_kg' => 3, 'percent' => 5, 'days' => 1]);
});

it('returns current weight without a change when there is no comparable weighing', function (string $date) {
    ($this->createWeight)($date, 60);
    ($this->createWeight)('2026-11-24 12:00:00', 80, true);

    $this->actingAs($this->user);
    ($this->getOverview)(['from' => '2026-11-20', 'to' => '2026-11-24'])->assertOk()
        ->assertJsonPath('data.summary.weight.current.weight_kg', 60)
        ->assertJsonPath('data.summary.weight.change', null);
})->with([
    'one weighing in period without a baseline' => '2026-11-20 04:00:00',
    'one weighing before the period' => '2026-11-20 02:59:59',
]);

it('returns no weight when there are only invalid or later weighings', function () {
    ($this->createWeight)('2026-11-24 12:00:00', 80, true);
    ($this->createWeight)('2026-11-25 03:00:00', 82);
    $this->actingAs($this->user);
    ($this->getOverview)()->assertOk()->assertJsonPath('data.summary.weight', ['current' => null, 'change' => null]);
});

it('audits reads for authorized roles', function (string $role) {
    $user = User::factory()->for($this->facility)->create();
    $user->assignRole(UserRole::rolesToAssign($role));
    Event::fake([RecordAccessed::class]);

    $this->actingAs($user);
    ($this->getOverview)()->assertOk();
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === 'report.resident-evolution'
        && $event->modelId === null && $event->residentId === (string) $this->resident->id
        && $event->userId === (string) $user->id && $event->action === 'view');
})->with(['admin', 'nurse', 'head_nurse', 'caregiver']);

it('rejects unauthorized roles and users without a facility', function (string $role, bool $hasFacility = true) {
    $user = User::factory()->withRole($role)->create(['facility_id' => $hasFacility ? $this->facility->id : null]);
    Event::fake([RecordAccessed::class]);
    $this->actingAs($user);
    ($this->getOverview)()->assertForbidden();
    Event::assertNotDispatched(RecordAccessed::class);
})->with(['doctor', 'nutritionist', 'kitchen', 'familiar', 'admin without facility' => ['admin', false]]);

it('requires authentication', function () {
    ($this->getOverview)()->assertUnauthorized();
});

it('rejects all inaccessible residents with the same response, even for an admin', function () {
    $foreign = Resident::factory()->for(Facility::factory())->create();
    $deleted = Resident::factory()->for($this->facility)->create();
    $deleted->delete();
    $admin = User::factory()->for($this->facility)->withRole('admin')->create();
    Event::fake([RecordAccessed::class]);

    $this->actingAs($admin);
    $invalid = ($this->getOverview)(['resident_id' => 'invalid'])->assertUnprocessable();
    foreach ([9999, $foreign->id, $deleted->id] as $id) {
        ($this->getOverview)(['resident_id' => $id, 'facility_id' => $foreign->facility_id])
            ->assertUnprocessable()->assertExactJson($invalid->json());
    }
    $this->getJson($this->endpoint)->assertUnprocessable()->assertJsonValidationErrors('resident_id');
    Event::assertNotDispatched(RecordAccessed::class);
});
