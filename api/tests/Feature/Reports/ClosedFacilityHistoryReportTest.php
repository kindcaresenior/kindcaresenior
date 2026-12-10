<?php

use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Policies\ReportPolicy;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Spatie\Permission\Models\Role;

/*
 * TASK-768a: the nursing evolutions report of a closed facility, opened by an
 * admin with the direct permission, and the facility_id selection contract.
 */

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    $this->travelTo(Carbon::parse('2026-11-24 15:00:00', 'UTC'));
    $this->own = Facility::factory()->create(['name' => 'Zeta Own']);
    $this->other = Facility::factory()->create(['name' => 'Beta Operational']);
    $this->closed = Facility::factory()->closed()->create(['name' => 'Alpha Closed']);
    $this->ownResident = Resident::factory()->create(['facility_id' => $this->own->id, 'name' => 'Own Resident']);
    $this->closedResident = Resident::factory()->create(['facility_id' => $this->closed->id, 'name' => 'Closed Resident']);
    $this->author = User::factory()->withRole('nurse')->create(['facility_id' => $this->own->id]);
    $this->url = '/api/reports/nursing-evolutions';
    $this->note = fn (Resident $resident, string $date = '2026-11-24 12:00:00') => NursingNote::factory()->create([
        'resident_id' => $resident->id, 'author_id' => $this->author->id, 'recorded_at' => $date, 'shift' => 'morning',
    ]);
    $this->grant = fn (User $user) => $user->givePermissionTo(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION);
    $this->admin = fn (?int $facilityId, bool $permission) => tap(
        User::factory()->withRole('admin')->create(['facility_id' => $facilityId]),
        fn (User $user) => $permission ? ($this->grant)($user) : null,
    );
    // Facility-selecting endpoints: list, export and resident search.
    $this->selecting = [$this->url, $this->url.'/export', $this->url.'/residents'];
    $this->csv = function (string $content): array {
        $stream = fopen('php://temp', 'r+');
        fwrite($stream, $content);
        rewind($stream);
        $rows = [];
        while (($row = fgetcsv($stream, 0, ';', '"', '')) !== false) {
            $rows[] = $row;
        }
        fclose($stream);

        return $rows;
    };
});

it('lets an admin with the permission read a closed facility, with or without a facility', function () {
    ($this->note)($this->closedResident);
    foreach ([$this->own->id, null] as $facilityId) {
        $admin = ($this->admin)($facilityId, true);
        $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id)->assertOk()
            ->assertJsonPath('data.facility', ['id' => $this->closed->id, 'name' => 'Alpha Closed', 'closed' => true])
            ->assertJsonPath('data.summary.total_notes', 1);
        $this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id)->assertOk();
        $this->actingAs($admin)->getJson($this->url.'/residents?facility_id='.$this->closed->id)->assertOk()
            ->assertJsonPath('data', [['id' => $this->closedResident->id, 'name' => 'Closed Resident']]);
        $ids = array_column($this->actingAs($admin)->getJson($this->url.'/facilities')->assertOk()->json('data'), 'id');
        expect($ids)->toBe($facilityId ? [$this->own->id, $this->closed->id] : [$this->closed->id]);
    }
});

it('refuses a closed facility to an admin without the permission', function () {
    $withFacility = ($this->admin)($this->own->id, false);
    foreach ($this->selecting as $url) {
        $this->actingAs($withFacility)->get($url.'?facility_id='.$this->closed->id, ['Accept' => 'application/json'])->assertForbidden();
    }
    $this->actingAs($withFacility)->getJson($this->url)->assertOk();
    $this->actingAs($withFacility)->getJson($this->url.'/facilities')->assertOk()
        ->assertJsonPath('data', [['id' => $this->own->id, 'name' => 'Zeta Own', 'closed' => false, 'closed_at' => null, 'is_own' => true]]);

    // Without a facility nor the permission there is no entry access: 403, not 422.
    $withoutFacility = ($this->admin)(null, false);
    foreach ([...$this->selecting, $this->url.'/facilities'] as $url) {
        $this->actingAs($withoutFacility)->get($url, ['Accept' => 'application/json'])->assertForbidden();
        $this->actingAs($withoutFacility)->get($url.'?facility_id='.$this->closed->id, ['Accept' => 'application/json'])->assertForbidden();
    }
});

it('needs the admin role and a direct permission to open a closed facility', function () {
    foreach (['nurse', 'caregiver'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->own->id]);
        ($this->grant)($user);
        foreach ($this->selecting as $url) {
            $this->actingAs($user)->get($url.'?facility_id='.$this->closed->id, ['Accept' => 'application/json'])->assertForbidden();
            $this->actingAs($user)->get($url, ['Accept' => 'application/json'])->assertOk();
        }
        $ids = array_column($this->actingAs($user)->getJson($this->url.'/facilities')->assertOk()->json('data'), 'id');
        expect($ids)->toBe([$this->own->id]);
    }

    // A permission inherited from the role is not a direct grant.
    Role::findByName('admin', 'web')->givePermissionTo(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION);
    $admin = ($this->admin)(null, false);
    expect($admin->can(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION))->toBeTrue();
    foreach ([...$this->selecting, $this->url.'/facilities'] as $url) {
        $this->actingAs($admin)->get($url.'?facility_id='.$this->closed->id, ['Accept' => 'application/json'])->assertForbidden();
    }
    $linkedAdmin = ($this->admin)($this->own->id, false);
    $this->actingAs($linkedAdmin)->getJson($this->url.'?facility_id='.$this->closed->id)->assertForbidden();
});

it('keeps the other roles out of every endpoint', function () {
    $this->getJson($this->url.'/facilities')->assertUnauthorized();
    $this->getJson($this->url.'/residents')->assertUnauthorized();
    foreach (['familiar', 'nutritionist', 'kitchen', 'doctor'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->own->id]);
        foreach ([...$this->selecting, $this->url.'/facilities'] as $url) {
            $this->actingAs($user)->get($url, ['Accept' => 'application/json'])->assertForbidden();
        }
    }
});

it('returns the same refusal for a missing, another operational and a closed facility', function () {
    Event::fake([RecordAccessed::class]);
    $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->own->id]);
    foreach ($this->selecting as $url) {
        $responses = [];
        foreach ([999999, $this->other->id, $this->closed->id] as $id) {
            $response = $this->actingAs($caregiver)->get($url.'?facility_id='.$id, ['Accept' => 'application/json']);
            $responses[] = [$response->status(), $response->getContent()];
        }
        expect(array_unique(array_map('serialize', $responses)))->toHaveCount(1)
            ->and($responses[0][0])->toBe(403)
            ->and(json_decode($responses[0][1], true)['message'])->toBe('This action is unauthorized.');
    }
    Event::assertNotDispatched(RecordAccessed::class);
});

it('rejects a malformed facility_id with 422 without looking up a facility', function () {
    Event::fake([RecordAccessed::class]);
    $admin = ($this->admin)($this->own->id, true);
    $facilityQueries = 0;
    DB::listen(function ($query) use (&$facilityQueries) {
        if (preg_match('/from\s+["`]?facilities["`]?/i', $query->sql)) {
            $facilityQueries++;
        }
    });
    foreach ($this->selecting as $url) {
        foreach (['facility_id[]='.$this->closed->id, 'facility_id=abc', 'facility_id=0', 'facility_id=-1', 'facility_id=1.0'] as $query) {
            $this->actingAs($admin)->getJson($url.'?'.$query)->assertUnprocessable()->assertJsonValidationErrors(['facility_id']);
        }
    }
    expect($facilityQueries)->toBe(0);
    Event::assertNotDispatched(RecordAccessed::class);
});

it('treats an empty facility_id as absent and authorizes the same value it validates', function () {
    ($this->note)($this->ownResident);
    ($this->note)($this->closedResident);
    Event::fake([RecordAccessed::class]);
    $admin = ($this->admin)($this->own->id, true);
    $this->actingAs($admin)->getJson($this->url.'?facility_id=')->assertOk()->assertJsonPath('data.facility.id', $this->own->id);
    $this->actingAs($admin)->getJson($this->url.'/residents?facility_id=')->assertOk()
        ->assertJsonPath('data', [['id' => $this->ownResident->id, 'name' => 'Own Resident']]);

    // "+<id>" passes the integer rule as <id>: the same facility was authorized.
    $this->actingAs($admin)->getJson($this->url.'?facility_id=%2B'.$this->closed->id)->assertOk()
        ->assertJsonPath('data.facility.id', $this->closed->id)->assertJsonPath('data.summary.total_notes', 1);
    $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->own->id]);
    $this->actingAs($caregiver)->getJson($this->url.'?facility_id=%2B'.$this->closed->id)->assertForbidden();
    $this->actingAs($caregiver)->getJson($this->url.'?facility_id=%2B'.$this->own->id)->assertOk()
        ->assertJsonPath('data.facility.id', $this->own->id);
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelId === (string) $this->closed->id && $event->userId === (string) $admin->id);
});

it('requires facility_id from a user without a facility and audits nothing', function () {
    Event::fake([RecordAccessed::class]);
    $admin = ($this->admin)(null, true);
    foreach ($this->selecting as $url) {
        $this->actingAs($admin)->getJson($url)->assertUnprocessable()->assertJsonValidationErrors(['facility_id']);
        $this->actingAs($admin)->getJson($url.'?facility_id=')->assertUnprocessable()->assertJsonValidationErrors(['facility_id']);
    }
    Event::assertNotDispatched(RecordAccessed::class);
});

it('still requires the permission when the own facility was closed', function () {
    ($this->note)($this->ownResident);
    $this->own->forceFill(['closed_at' => now()])->save();
    $withPermission = ($this->admin)($this->own->id, true);
    $withoutPermission = ($this->admin)($this->own->id, false);
    $this->actingAs($withPermission)->getJson($this->url)->assertOk()
        ->assertJsonPath('data.facility', ['id' => $this->own->id, 'name' => 'Zeta Own', 'closed' => true])
        ->assertJsonPath('data.summary.total_notes', 1);
    $this->actingAs($withPermission)->getJson($this->url.'/facilities')->assertOk()
        ->assertJsonPath('data.0.id', $this->own->id)->assertJsonPath('data.0.is_own', true)->assertJsonPath('data.0.closed', true);
    foreach ($this->selecting as $url) {
        $this->actingAs($withoutPermission)->get($url, ['Accept' => 'application/json'])->assertForbidden();
        $this->actingAs($withoutPermission)->get($url.'?facility_id='.$this->own->id, ['Accept' => 'application/json'])->assertForbidden();
    }
    $this->actingAs($withoutPermission)->getJson($this->url.'/facilities')->assertOk()->assertJsonPath('data', []);
});

it('shows only the selected facility in summary, rows, pages, CSV and resident search', function () {
    foreach (range(1, 27) as $i) {
        ($this->note)($this->closedResident);
    }
    $second = Resident::factory()->create(['facility_id' => $this->closed->id, 'name' => 'Closed Second']);
    ($this->note)($second);
    foreach (range(1, 3) as $i) {
        ($this->note)($this->ownResident);
    }
    $admin = ($this->admin)($this->own->id, true);
    $closedNoteIds = NursingNote::query()->whereIn('resident_id', [$this->closedResident->id, $second->id])->pluck('id')->all();

    $first = $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id)->assertOk()
        ->assertJsonPath('data.summary', ['total_notes' => 28, 'residents_with_notes' => 2])
        ->assertJsonPath('data.pagination.total', 28)->assertJsonPath('data.pagination.last_page', 2);
    $last = $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id.'&page=2')->assertOk();
    $listed = array_column([...$first->json('data.rows'), ...$last->json('data.rows')], 'id');
    expect($listed)->toHaveCount(28)->and(array_diff($listed, $closedNoteIds))->toBe([]);

    $rows = ($this->csv)($this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id)->streamedContent());
    array_shift($rows);
    expect($rows)->toHaveCount(28)->and(array_diff(array_map(fn ($row) => (int) $row[0], $rows), $closedNoteIds))->toBe([]);

    $this->actingAs($admin)->getJson($this->url.'/residents?facility_id='.$this->closed->id)->assertOk()
        ->assertJsonPath('data', [['id' => $this->closedResident->id, 'name' => 'Closed Resident'], ['id' => $second->id, 'name' => 'Closed Second']]);

    $this->actingAs($admin)->getJson($this->url)->assertOk()
        ->assertJsonPath('data.summary', ['total_notes' => 3, 'residents_with_notes' => 1]);
    $this->actingAs($admin)->getJson($this->url.'/residents')->assertOk()
        ->assertJsonPath('data', [['id' => $this->ownResident->id, 'name' => 'Own Resident']]);
});

it('validates resident_id in the selected facility', function () {
    $admin = ($this->admin)($this->own->id, true);
    $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id.'&resident_id='.$this->ownResident->id)
        ->assertUnprocessable()->assertJsonValidationErrors(['resident_id']);
    $this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id.'&resident_id='.$this->ownResident->id, ['Accept' => 'application/json'])
        ->assertUnprocessable();
    $this->actingAs($admin)->getJson($this->url.'?resident_id='.$this->closedResident->id)
        ->assertUnprocessable()->assertJsonValidationErrors(['resident_id']);
    $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id.'&resident_id='.$this->closedResident->id)->assertOk();
});

it('appends the facility columns to every CSV row and keeps the file name', function () {
    ($this->note)($this->closedResident);
    ($this->note)($this->closedResident, '2026-11-23 12:00:00');
    $admin = ($this->admin)(null, true);
    $response = $this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id.'&to=2026-11-24')->assertOk();
    expect($response->headers->get('Content-Disposition'))->toContain('nursing-evolutions-2026-11-24.csv');
    $rows = ($this->csv)($response->streamedContent());
    expect(array_shift($rows))->toBe(["\xEF\xBB\xBFnote_id", 'recorded_at', 'resident_id', 'resident_name', 'shift', 'author_id', 'author_name', 'facility_id', 'facility_name']);
    expect($rows)->toHaveCount(2);
    foreach ($rows as $row) {
        expect($row)->toHaveCount(9)
            ->and($row[2])->toBe((string) $this->closedResident->id)
            ->and($row[3])->toBe('Closed Resident')
            ->and($row[4])->toBe('morning')
            ->and($row[5])->toBe((string) $this->author->id)
            ->and(array_slice($row, 7))->toBe([(string) $this->closed->id, 'Alpha Closed']);
    }
    $own = ($this->csv)($this->actingAs($this->author)->get($this->url.'/export')->streamedContent());
    expect($own[0])->toHaveCount(9);
});

it('audits the selected facility id on view and export', function () {
    Event::fake([RecordAccessed::class]);
    $admin = ($this->admin)($this->own->id, true);
    $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id)->assertOk();
    $this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id)->assertOk();
    $this->actingAs($admin)->getJson($this->url)->assertOk();
    $this->actingAs($admin)->get($this->url.'/export')->assertOk();
    foreach (['view', 'export'] as $action) {
        foreach ([$this->closed->id, $this->own->id] as $facilityId) {
            Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === 'report.nursing-evolutions'
                && $event->action === $action && $event->modelId === (string) $facilityId
                && $event->residentId === null && $event->userId === (string) $admin->id);
        }
    }
    Event::assertDispatchedTimes(RecordAccessed::class, 4);

    // The selector endpoints only show names: no audit.
    $this->actingAs($admin)->getJson($this->url.'/facilities')->assertOk();
    $this->actingAs($admin)->getJson($this->url.'/residents?facility_id='.$this->closed->id)->assertOk();
    Event::assertDispatchedTimes(RecordAccessed::class, 4);
});

it('persists the selected facility id in audit_logs', function () {
    // No Event::fake(): the listener really writes the row.
    $admin = ($this->admin)($this->own->id, true);
    $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id)->assertOk();
    $this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id)->assertOk();
    foreach (['view', 'export'] as $action) {
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $admin->id, 'model_type' => 'report.nursing-evolutions',
            'model_id' => $this->closed->id, 'resident_id' => null, 'action' => $action,
        ]);
    }
    expect($this->closed->id)->not->toBe($admin->facility_id);
    $this->assertDatabaseMissing('audit_logs', ['model_type' => 'report.nursing-evolutions', 'model_id' => $this->own->id]);
});

it('keeps the own facility report unchanged for admin, nurse and caregiver', function () {
    $note = ($this->note)($this->ownResident);
    ($this->note)($this->closedResident);
    foreach (['admin', 'nurse', 'caregiver'] as $role) {
        $user = User::factory()->withRole($role)->create(['facility_id' => $this->own->id]);
        $response = $this->actingAs($user)->getJson($this->url)->assertOk()
            ->assertJsonPath('data.facility', ['id' => $this->own->id, 'name' => 'Zeta Own', 'closed' => false])
            ->assertJsonPath('data.summary', ['total_notes' => 1, 'residents_with_notes' => 1])
            ->assertJsonPath('data.rows.0.id', $note->id)
            ->assertJsonPath('data.pagination.total', 1);
        expect(array_keys($response->json('data')))->toBe(['facility', 'period', 'summary', 'rows', 'pagination']);
    }
});

it('lists the selectable facilities with the own one first, then by name', function () {
    $older = Facility::factory()->create(['name' => 'Aardvark Closed']);
    $older->forceFill(['closed_at' => '2026-10-01 10:00:00'])->save();
    $admin = ($this->admin)($this->own->id, true);
    $this->actingAs($admin)->getJson($this->url.'/facilities')->assertOk()->assertExactJson(['data' => [
        ['id' => $this->own->id, 'name' => 'Zeta Own', 'closed' => false, 'closed_at' => null, 'is_own' => true],
        ['id' => $older->id, 'name' => 'Aardvark Closed', 'closed' => true, 'closed_at' => '2026-10-01T10:00:00+00:00', 'is_own' => false],
        ['id' => $this->closed->id, 'name' => 'Alpha Closed', 'closed' => true, 'closed_at' => $this->closed->fresh()->closed_at->toIso8601String(), 'is_own' => false],
    ]]);
});

it('searches up to 20 residents by name, discharged included and deleted excluded', function () {
    foreach (range(1, 22) as $i) {
        Resident::factory()->create(['facility_id' => $this->closed->id, 'name' => sprintf('Maria %02d', $i)]);
    }
    $discharged = Resident::factory()->create(['facility_id' => $this->closed->id, 'name' => 'Joana Saida', 'status' => 'discharged']);
    Resident::factory()->create(['facility_id' => $this->closed->id, 'name' => 'Joana Removida'])->delete();
    $admin = ($this->admin)(null, true);
    $maria = $this->actingAs($admin)->getJson($this->url.'/residents?facility_id='.$this->closed->id.'&search=maria')->assertOk()->json('data');
    expect($maria)->toHaveCount(20)->and($maria[0])->toBe(['id' => $maria[0]['id'], 'name' => 'Maria 01']);
    $this->actingAs($admin)->getJson($this->url.'/residents?facility_id='.$this->closed->id.'&search=Joana')->assertOk()
        ->assertExactJson(['data' => [['id' => $discharged->id, 'name' => 'Joana Saida']]]);
});

it('never changes closed_at when reading or exporting', function () {
    ($this->note)($this->closedResident);
    $closedAt = $this->closed->fresh()->closed_at->toIso8601String();
    $admin = ($this->admin)(null, true);
    $this->actingAs($admin)->getJson($this->url.'?facility_id='.$this->closed->id)->assertOk();
    $this->actingAs($admin)->get($this->url.'/export?facility_id='.$this->closed->id)->assertOk()->streamedContent();
    expect($this->closed->fresh()->closed_at->toIso8601String())->toBe($closedAt);
});
