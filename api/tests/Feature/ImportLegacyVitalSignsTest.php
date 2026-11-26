<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Models\VitalSign;
use App\Services\LegacyVitalSignsImporter;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $facility = Facility::factory()->create();
    $this->resident = Resident::factory()->create(['facility_id' => $facility->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id]);
});

function legacyNote(object $test, string $body, array $extra = []): NursingNote
{
    return NursingNote::factory()->create(array_merge([
        'resident_id' => $test->resident->id,
        'author_id' => $test->nurse->id,
        'note' => "[SINAIS_VITAIS]\n{$body}\n[/SINAIS_VITAIS]\nFree text",
    ], $extra));
}

it('imports valid blocks including decimal comma', function () {
    $note = legacyNote($this, "PA: 120/80\nFC: 72\nTemp: 36,5\nSpO2: 98%\nFR:\nGlicemia: 95", ['recorded_at' => '2026-05-01 10:00:00']);

    $this->artisan('vital-signs:import-legacy')->assertSuccessful();

    $vital = VitalSign::sole();
    expect($vital->nursing_note_id)->toBe($note->id)
        ->and($vital->resident_id)->toBe($this->resident->id)
        ->and($vital->recorded_by)->toBe($this->nurse->id)
        ->and($vital->measured_at->toDateTimeString())->toBe('2026-05-01 10:00:00')
        ->and($vital->systolic_pressure)->toBe(120)
        ->and((float) $vital->temperature)->toBe(36.5)
        ->and($vital->respiratory_rate)->toBeNull()
        ->and($vital->blood_glucose)->toBe(95);
});

it('lists cmHg, malformed and out of range blocks without importing them', function () {
    $cmHg = legacyNote($this, "PA: 12x8\nFC: 72");
    $bad = legacyNote($this, 'PA: 12080');
    $range = legacyNote($this, 'Temp: 365');
    $order = legacyNote($this, 'PA: 80/120');

    $this->artisan('vital-signs:import-legacy')
        ->expectsOutputToContain('Imported: 0, skipped: 0, failed: 4')
        ->expectsOutputToContain('cmHg (e.g. 12x8): 1')
        ->expectsOutputToContain('out_of_range:systolic_pressure,out_of_range:diastolic_pressure')
        ->expectsOutputToContain('invalid_format:blood_pressure')
        ->expectsOutputToContain('out_of_range:temperature')
        ->assertSuccessful();

    expect(VitalSign::count())->toBe(0);
});

it('reports the fixed reason codes from the importer', function () {
    $importer = app(LegacyVitalSignsImporter::class);

    expect($importer->importNote(legacyNote($this, 'PA: 80/120')->id)['errors'])->toBe(['diastolic_not_lower'])
        ->and($importer->importNote(legacyNote($this, 'PA: 12x8')->id)['reason'])->toBe('out_of_range:systolic_pressure')
        ->and($importer->importNote(legacyNote($this, 'Temp: 36.55')->id)['reason'])->toBe('invalid_format:temperature');
});

it('skips notes without a block, with an empty block and deleted notes', function () {
    NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'note' => 'Plain']);
    NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'note' => "[SINAIS_VITAIS]\nFC: 72\nno end"]);
    legacyNote($this, 'FC:');
    legacyNote($this, 'FC: 72')->delete();

    $this->artisan('vital-signs:import-legacy')->expectsOutputToContain('Imported: 0, skipped: 2, failed: 0')->assertSuccessful();
    expect(VitalSign::withTrashed()->count())->toBe(0);
});

it('writes nothing with --dry-run', function () {
    legacyNote($this, 'FC: 72');
    legacyNote($this, 'PA: 12x8');

    $this->artisan('vital-signs:import-legacy --dry-run')
        ->expectsOutputToContain('[dry-run] Imported: 1, skipped: 0, failed: 1')
        ->assertSuccessful();

    expect(VitalSign::count())->toBe(0);
});

it('is idempotent and honours --resident', function () {
    $other = Resident::factory()->create(['facility_id' => $this->resident->facility_id]);
    legacyNote($this, 'FC: 72');
    $skipped = NursingNote::factory()->create(['resident_id' => $other->id, 'author_id' => $this->nurse->id, 'note' => "[SINAIS_VITAIS]\nFC: 70\n[/SINAIS_VITAIS]"]);

    $this->artisan('vital-signs:import-legacy', ['--resident' => $this->resident->id])->assertSuccessful();
    $this->artisan('vital-signs:import-legacy', ['--resident' => $this->resident->id])->expectsOutputToContain('Imported: 0')->assertSuccessful();

    expect(VitalSign::count())->toBe(1)
        ->and(VitalSign::where('nursing_note_id', $skipped->id)->exists())->toBeFalse();
});

it('does not recreate a removed row and never changes the note text, nor audits', function () {
    $text = "[SINAIS_VITAIS]\nPA: 120/80\n[/SINAIS_VITAIS]\nText";
    $note = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'note' => $text]);
    $url = "/api/residents/{$this->resident->id}/nursing-notes";
    $status = fn ($response) => $response->assertOk()->assertJsonPath('data.note', $text)->json('data.vital_signs_status');
    $list = fn () => collect($this->actingAs($this->nurse)->getJson($url)->json('data'))->firstWhere('id', $note->id);

    expect($list()['vital_signs_status'])->toBe('none');

    Event::fake([RecordModified::class, RecordAccessed::class]);
    $this->artisan('vital-signs:import-legacy')->assertSuccessful();
    Event::assertNotDispatched(RecordModified::class);
    Event::assertNotDispatched(RecordAccessed::class);

    expect($list()['vital_signs_status'])->toBe('recorded');
    expect($status($this->putJson("{$url}/{$note->id}", ['vital_signs' => null])))->toBe('removed');

    $this->artisan('vital-signs:import-legacy')->expectsOutputToContain('Imported: 0, skipped: 0, failed: 0')->assertSuccessful();

    expect($list()['vital_signs_status'])->toBe('removed')
        ->and(VitalSign::withTrashed()->count())->toBe(1)
        ->and($note->fresh()->note)->toBe($text);
});

it('revalidates inside importNote when the note is deleted after selection', function () {
    $note = legacyNote($this, 'FC: 72');
    $note->delete();

    $result = app(LegacyVitalSignsImporter::class)->importNote($note->id);

    expect($result['status'])->toBe('skipped')->and($result['reason'])->toBe('note_deleted')
        ->and(VitalSign::withTrashed()->count())->toBe(0);
});

it('revalidates inside importNote when a row appeared after selection', function () {
    $note = legacyNote($this, 'FC: 72');
    VitalSign::factory()->create(['resident_id' => $this->resident->id, 'nursing_note_id' => $note->id, 'heart_rate' => 99]);

    $result = app(LegacyVitalSignsImporter::class)->importNote($note->id);

    expect($result['reason'])->toBe('already_has_row')
        ->and(VitalSign::withTrashed()->count())->toBe(1)
        ->and(VitalSign::first()->heart_rate)->toBe(99);
});
