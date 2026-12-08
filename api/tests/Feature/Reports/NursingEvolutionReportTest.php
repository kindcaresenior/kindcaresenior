<?php

use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\VitalSign;
use App\Policies\ReportPolicy;
use App\Services\Reports\CsvReportExporter;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    $this->travelTo(Carbon::parse('2026-11-24 15:00:00', 'UTC'));
    $this->facility = Facility::factory()->create();
    $this->otherFacility = Facility::factory()->create();
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->url = '/api/reports/nursing-evolutions';
    $this->note = fn (Resident $resident, string $date = '2026-11-24 12:00:00') => NursingNote::factory()->create([
        'resident_id' => $resident->id, 'author_id' => $this->user->id, 'recorded_at' => $date, 'shift' => 'morning',
    ]);
});

it('scopes the report to the own facility and audits reads and exports with its id', function () {
    $own = ($this->note)($this->resident);
    $foreign = Resident::factory()->create(['facility_id' => $this->otherFacility->id]);
    ($this->note)($foreign);
    Event::fake([RecordAccessed::class]);
    $this->actingAs($this->user)->getJson($this->url)
        ->assertOk()->assertJsonPath('data.summary.total_notes', 1)
        ->assertJsonPath('data.rows.0.id', $own->id)
        ->assertJsonPath('data.period.timezone', 'America/Sao_Paulo')
        ->assertJsonPath('data.facility', ['id' => $this->facility->id, 'name' => $this->facility->name, 'closed' => false]);
    $this->actingAs($this->user)->get($this->url.'/export')->assertOk()->streamedContent();
    foreach (['view', 'export'] as $action) {
        Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === 'report.nursing-evolutions'
            && $event->action === $action && $event->modelId === (string) $this->facility->id && $event->residentId === null);
    }
    $this->actingAs($this->user)->getJson($this->url.'?resident_id='.$foreign->id)->assertUnprocessable();
});

it('refuses the id of another operational facility', function () {
    Event::fake([RecordAccessed::class]);
    $this->actingAs($this->user)->getJson($this->url.'?facility_id='.$this->otherFacility->id)
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($this->user)->get($this->url.'/export?facility_id='.$this->otherFacility->id)->assertForbidden();
    Event::assertNotDispatched(RecordAccessed::class);
});

it('validates dates and applies local day boundaries', function () {
    $in = ($this->note)($this->resident, '2026-11-24 03:00:00');
    ($this->note)($this->resident, '2026-11-24 02:59:59');
    // Local midnight of the next day is the exclusive end of the window.
    ($this->note)($this->resident, '2026-11-25 03:00:00');
    $this->actingAs($this->user)->getJson($this->url.'?from=2026-11-24&to=2026-11-24')
        ->assertOk()->assertJsonPath('data.summary.total_notes', 1)->assertJsonPath('data.rows.0.id', $in->id);
    foreach (['from=2026-11-25&to=2026-11-24', 'from=2025-11-23&to=2026-11-24', 'shift=bad', 'per_page=5', 'page=0'] as $query) {
        $this->actingAs($this->user)->getJson($this->url.'?'.$query)->assertUnprocessable();
    }
    $this->actingAs($this->user)->getJson($this->url.'?from=2025-11-24&to=2026-11-24')->assertOk();
});

it('exports every row across the 500 row boundary in stable order', function () {
    NursingNote::factory()->count(505)->create([
        'resident_id' => $this->resident->id, 'author_id' => $this->user->id,
        'recorded_at' => '2026-11-24 12:00:00', 'shift' => 'morning',
    ]);
    NursingNote::factory()->count(5)->create([
        'resident_id' => $this->resident->id, 'author_id' => $this->user->id,
        'recorded_at' => '2026-11-24 13:00:00', 'shift' => 'morning',
    ]);
    $result = $this->actingAs($this->user)->getJson($this->url)->assertOk();
    expect($result->json('data.summary.total_notes'))->toBe(510);
    $csv = $this->actingAs($this->user)->get($this->url.'/export')->streamedContent();
    $stream = fopen('php://temp', 'r+');
    fwrite($stream, $csv);
    rewind($stream);
    $header = fgetcsv($stream, 0, ';', '"', '');
    expect($header)->toBe(["\xEF\xBB\xBFnote_id", 'recorded_at', 'resident_id', 'resident_name', 'shift', 'author_id', 'author_name', 'facility_id', 'facility_name']);
    $ids = [];
    while (($row = fgetcsv($stream, 0, ';', '"', '')) !== false) {
        $ids[] = (int) $row[0];
        expect($row[1])->toEndWith('-03:00');
    }
    fclose($stream);
    $listed = [];
    for ($page = 1; $page <= 21; $page++) {
        $response = $this->actingAs($this->user)->getJson($this->url.'?page='.$page)->assertOk();
        expect($response->json('data.summary.total_notes'))->toBe(510);
        $listed = array_merge($listed, array_column($response->json('data.rows'), 'id'));
    }
    expect($ids)->toHaveCount(510)->toBe($listed);
});

it('enforces roles on both endpoints', function () {
    $this->getJson($this->url)->assertUnauthorized();
    foreach (['admin', 'nurse', 'caregiver', 'nutritionist', 'kitchen', 'familiar', 'doctor'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->facility->id]);
        $expected = in_array($role, ['admin', 'nurse', 'caregiver']) ? 200 : 403;
        $this->actingAs($user)->getJson($this->url)->assertStatus($expected);
        $this->actingAs($user)->get($this->url.'/export')->assertStatus($expected);
    }
    foreach (['occupancy', 'medication-adherence', 'stock', 'nutrition'] as $report) {
        $this->actingAs($this->user)->getJson('/api/reports/'.$report)->assertForbidden();
    }
    $withoutFacility = User::factory()->withRole('nurse')->create(['facility_id' => null]);
    $this->actingAs($withoutFacility)->getJson($this->url)->assertForbidden();
    $this->actingAs($withoutFacility)->get($this->url.'/export')->assertForbidden();
    $headNurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $headNurse->assignRole('head_nurse');
    $this->actingAs($headNurse)->getJson($this->url)->assertOk();
    $this->actingAs($headNurse)->get($this->url.'/export')->assertOk();
});

it('allows caregivers to access the report hub policy', function () {
    $policy = app(ReportPolicy::class);
    expect($policy->viewAny($this->user))->toBeTrue();
    foreach (['kitchen', 'familiar'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->facility->id]);
        expect($policy->viewAny($user))->toBeFalse();
    }
});

it('uses one timezone lookup per request, including streamed rows', function () {
    NursingNote::factory()->count(30)->create([
        'resident_id' => $this->resident->id, 'author_id' => $this->user->id,
        'recorded_at' => '2026-11-24 12:00:00', 'shift' => 'morning',
    ]);
    $settingsQueries = 0;
    DB::listen(function ($query) use (&$settingsQueries) {
        if (str_contains(strtolower($query->sql), 'system_settings')) {
            $settingsQueries++;
        }
    });
    $this->actingAs($this->user)->getJson($this->url)->assertOk();
    expect($settingsQueries)->toBe(1);
    $settingsQueries = 0;
    $this->actingAs($this->user)->get($this->url.'/export')->assertOk()->streamedContent();
    expect($settingsQueries)->toBe(1);
});

it('uses the configured local period and returns empty CSV headers', function () {
    $this->actingAs($this->user)->getJson($this->url)->assertOk()
        ->assertJsonPath('data.period.from', '2026-10-26')->assertJsonPath('data.period.to', '2026-11-24');
    foreach ([7, 30, 90] as $days) {
        $from = Carbon::parse('2026-11-24')->subDays($days - 1)->toDateString();
        $this->actingAs($this->user)->getJson($this->url.'?from='.$from.'&to=2026-11-24')
            ->assertOk()->assertJsonPath('data.period.from', $from);
    }
    $csv = $this->actingAs($this->user)->get($this->url.'/export')->streamedContent();
    expect($csv)->toBe("\xEF\xBB\xBFnote_id;recorded_at;resident_id;resident_name;shift;author_id;author_name;facility_id;facility_name\n");
    $note = ($this->note)($this->resident, '2026-11-25 01:00:00');
    $this->actingAs($this->user)->getJson($this->url.'?from=2026-11-24&to=2026-11-24')
        ->assertOk()->assertJsonPath('data.rows.0.id', $note->id)->assertJsonPath('data.rows.0.recorded_at', '2026-11-24T22:00:00-03:00');
});

it('excludes deleted data, includes inactive residents and applies shift and resident filters', function () {
    $inactive = Resident::factory()->create(['facility_id' => $this->facility->id, 'status' => 'discharged']);
    $deleted = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $included = ($this->note)($inactive);
    ($this->note)($deleted);
    $deleted->delete();
    ($this->note)($this->resident)->delete();
    $this->actingAs($this->user)->getJson($this->url.'?resident_id='.$inactive->id.'&shift=morning')
        ->assertOk()->assertJsonPath('data.summary.total_notes', 1)
        ->assertJsonPath('data.summary.residents_with_notes', 1)
        ->assertJsonPath('data.rows.0.id', $included->id)
        ->assertJsonPath('data.rows.0.vital_signs_status', 'none');
    $this->actingAs($this->user)->getJson($this->url.'?resident_id='.$deleted->id)->assertUnprocessable();
    $this->actingAs($this->user)->getJson($this->url.'?shift=night')
        ->assertOk()->assertJsonPath('data.summary.total_notes', 0)->assertJsonCount(0, 'data.rows');
});

it('returns identical resident errors for invalid, missing, deleted and foreign residents', function () {
    $foreign = Resident::factory()->create(['facility_id' => $this->otherFacility->id]);
    $deleted = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $deleted->delete();
    $errors = [];
    foreach (['invalid', 999999, $foreign->id, $deleted->id] as $id) {
        $errors[] = $this->actingAs($this->user)->getJson($this->url.'?resident_id='.$id)
            ->assertUnprocessable()->json('errors.resident_id');
    }
    expect(array_unique(array_map('serialize', $errors)))->toHaveCount(1);
});

it('retains deleted authors and distinguishes removed vital signs', function () {
    $note = ($this->note)($this->resident);
    $vital = VitalSign::factory()->create(['nursing_note_id' => $note->id, 'resident_id' => $this->resident->id]);
    $this->user->delete();
    $reader = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->actingAs($reader)->getJson($this->url)->assertOk()
        ->assertJsonPath('data.rows.0.author.name', $this->user->name)
        ->assertJsonPath('data.rows.0.vital_signs_status', 'recorded');
    $vital->delete();
    $this->actingAs($reader)->getJson($this->url)->assertOk()
        ->assertJsonPath('data.rows.0.vital_signs_status', 'removed')
        ->assertJsonPath('data.rows.0.vital_signs', null);
    $csv = $this->actingAs($reader)->get($this->url.'/export')->streamedContent();
    expect($csv)->toContain($this->user->name);
});

it('neutralizes spreadsheet formulas without breaking CSV cells or typed numbers', function () {
    $values = ['=1', ' +2', "\t@SUM(A1)", '-1', "\x01=1", "\x02+2", "\x03-3", "\x04@x", "\rtext", "\ntext", "a;\"b\"\r\nline\\", -4, 3.5, true, null];
    $response = app(CsvReportExporter::class)->download('test', '2026-11-24', array_fill(0, count($values), 'column'), [$values]);
    ob_start();
    $response->sendContent();
    $csv = ob_get_clean();
    $stream = fopen('php://temp', 'r+');
    fwrite($stream, $csv);
    rewind($stream);
    fgetcsv($stream, 0, ';', '"', '');
    $row = fgetcsv($stream, 0, ';', '"', '');
    expect($row)->toBe(["'=1", "' +2", "'\t@SUM(A1)", "'-1", "'\x01=1", "'\x02+2", "'\x03-3", "'\x04@x", "'\rtext", "'\ntext", "a;\"b\"\r\nline\\", '-4', '3.5', 'true', '']);
    expect(fgetcsv($stream, 0, ';', '"', ''))->toBeFalse();
    fclose($stream);
});
