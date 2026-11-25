<?php

use App\Enums\AnthropometricStatus;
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
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id, 'name' => '=Resident']);
    $this->exportUrl = fn (array $filters = []) => '/api/reports/resident-evolution/export?'.http_build_query($filters + [
        'resident_id' => $this->resident->id, 'from' => '2026-11-24', 'to' => '2026-11-24',
    ]);
});

it('exports all valid measurements in time order using the report timezone', function () {
    $vital = [
        'resident_id' => $this->resident->id, 'recorded_by' => $this->user->id,
        'systolic_pressure' => null, 'diastolic_pressure' => null, 'heart_rate' => null,
        'temperature' => null, 'oxygen_saturation' => null, 'respiratory_rate' => null, 'blood_glucose' => null,
    ];
    VitalSign::factory()->create(['measured_at' => '2026-11-25 01:00:00', 'temperature' => 36.5] + $vital);
    VitalSign::factory()->create(['measured_at' => '2026-11-24 03:00:00', 'blood_glucose' => 110] + $vital);
    VitalSign::factory()->create(['measured_at' => '2026-11-25 03:00:00', 'blood_glucose' => 111] + $vital);
    VitalSign::factory()->create(['measured_at' => '2026-11-24 04:00:00', 'blood_glucose' => 112] + $vital)->delete();
    VitalSign::factory()->create([
        'measured_at' => '2026-11-24 04:00:00',
        'resident_id' => Resident::factory()->create(['facility_id' => $this->facility->id])->id,
        'blood_glucose' => 113,
    ] + $vital);

    $weight = ['weight_kg' => 60.5, 'height_cm' => 160.5, 'bmi' => 23.5, 'recorded_by' => $this->user->id, 'is_estimated' => true];
    $this->resident->anthropometricMeasurements()->create(['measured_at' => '2026-11-24 18:00:00'] + $weight);
    $this->resident->anthropometricMeasurements()->create(['measured_at' => '2026-11-24 19:00:00'] + $weight)
        ->forceFill([
            'status' => AnthropometricStatus::EnteredInError,
            'invalidated_by' => $this->user->id,
            'invalidated_at' => now(),
            'invalidation_reason' => 'Wrong scale',
        ])->save();

    $this->actingAs($this->user)->getJson(str_replace('/export?', '/charts?', ($this->exportUrl)()))
        ->assertOk()
        ->assertJsonPath('data.vital_signs', []);

    Event::fake([RecordAccessed::class]);
    $csv = $this->actingAs($this->user)->get(($this->exportUrl)())
        ->assertOk()
        ->assertDownload("resident-evolution-{$this->resident->id}-2026-11-24.csv")
        ->streamedContent();

    expect($csv)->toStartWith("\xEF\xBB\xBF");
    $stream = fopen('php://memory', 'w+');
    fwrite($stream, substr($csv, 3));
    rewind($stream);
    $rows = [];
    while (($row = fgetcsv($stream, 0, ';', '"', '')) !== false) {
        $rows[] = $row;
    }
    fclose($stream);

    $id = (string) $this->resident->id;
    $author = (string) $this->user->id;
    $authorName = $this->user->name;
    $name = "'=Resident";
    expect($rows)->toBe([
        ['type', 'measured_at', 'resident_id', 'resident_name', 'systolic', 'diastolic', 'heart_rate', 'temperature',
            'oxygen_saturation', 'respiratory_rate', 'blood_glucose', 'weight_kg', 'height_cm', 'bmi', 'is_estimated', 'recorded_by', 'recorded_by_name'],
        ['vital_signs', '2026-11-24T00:00:00-03:00', $id, $name, '', '', '', '', '', '', '110', '', '', '', '', $author, $authorName],
        ['weight', '2026-11-24T15:00:00-03:00', $id, $name, '', '', '', '', '', '', '', '60.5', '160.5', '23.5', 'true', $author, $authorName],
        ['vital_signs', '2026-11-24T22:00:00-03:00', $id, $name, '', '', '', '36.5', '', '', '', '', '', '', '', $author, $authorName],
    ]);

    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === 'report.resident-evolution'
        && $event->residentId === $id && $event->userId === $author && $event->action === 'export');
});

it('rejects a foreign resident even with their facility in the query', function () {
    Event::fake([RecordAccessed::class]);
    $foreign = Resident::factory()->for(Facility::factory())->create();
    $this->actingAs($this->user)->getJson(($this->exportUrl)([
        'resident_id' => $foreign->id, 'facility_id' => $foreign->facility_id,
    ]))->assertUnprocessable()->assertJsonValidationErrors('resident_id');
    Event::assertNotDispatched(RecordAccessed::class);
});

it('rejects a user without a facility', function () {
    $this->actingAs(User::factory()->withRole('caregiver')->create(['facility_id' => null]))
        ->getJson(($this->exportUrl)())->assertForbidden();
});
