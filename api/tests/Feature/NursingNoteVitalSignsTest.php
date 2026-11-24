<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Resources\NursingNoteResource;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Models\VitalSign;
use App\Services\NursingNoteWriteService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Symfony\Component\HttpKernel\Exception\HttpException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->facility = Facility::factory()->create();
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->url = "/api/residents/{$this->resident->id}/nursing-notes";
    $this->vitals = [
        'systolic_pressure' => 120, 'diastolic_pressure' => 80, 'heart_rate' => 72,
        'temperature' => 36.5, 'oxygen_saturation' => 98, 'respiratory_rate' => 16, 'blood_glucose' => 95,
    ];
});

function noteBody(array $extra = []): array
{
    return array_merge(['note' => 'Evolution', 'shift' => 'morning', 'recorded_at' => now()->toDateString()], $extra);
}

it('creates a note with vital signs and numeric output', function () {
    $response = $this->actingAs($this->caregiver)
        ->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))
        ->assertCreated()
        ->assertJsonPath('data.vital_signs_status', 'recorded')
        ->assertJsonPath('data.vital_signs.temperature', 36.5)
        ->assertJsonPath('data.vital_signs.systolic_pressure', 120);

    expect($response->json('data.vital_signs.temperature'))->toBeFloat()
        ->and($response->json('data.vital_signs.heart_rate'))->toBeInt();

    $vital = VitalSign::first();
    expect($vital->nursing_note_id)->toBe($response->json('data.id'))
        ->and($vital->recorded_by)->toBe($this->caregiver->id)
        ->and($vital->measured_at->equalTo(NursingNote::first()->recorded_at))->toBeTrue();
});

it('creates a note without vital signs and treats an empty object as absent', function (mixed $payload) {
    $this->actingAs($this->nurse)
        ->postJson($this->url, noteBody($payload === 'absent' ? [] : ['vital_signs' => $payload]))
        ->assertCreated()
        ->assertJsonPath('data.vital_signs', null)
        ->assertJsonPath('data.vital_signs_status', 'none');

    expect(VitalSign::withTrashed()->count())->toBe(0);
})->with(['absent', [[]], [null], [['heart_rate' => null]]]);

it('ignores unknown vital sign keys', function () {
    $this->actingAs($this->nurse)
        ->postJson($this->url, noteBody(['vital_signs' => ['heart_rate' => 70, 'weight' => 80, 'resident_id' => 999]]))
        ->assertCreated();

    expect(VitalSign::first()->heart_rate)->toBe(70)
        ->and(VitalSign::first()->resident_id)->toBe($this->resident->id);
});

it('validates every range and rule with english messages', function (array $vitals, string $key, string $message) {
    $response = $this->actingAs($this->nurse)
        ->postJson($this->url, noteBody(['vital_signs' => $vitals]))
        ->assertStatus(422);

    expect($response->json('errors')[$key][0])->toBe($message);

    expect(NursingNote::count())->toBe(0)->and(VitalSign::count())->toBe(0);
})->with([
    'between systolic' => [['systolic_pressure' => 20, 'diastolic_pressure' => 10], 'vital_signs.systolic_pressure', 'The vital signs.systolic pressure field must be between 40 and 300.'],
    'between diastolic' => [['systolic_pressure' => 120, 'diastolic_pressure' => 10], 'vital_signs.diastolic_pressure', 'The vital signs.diastolic pressure field must be between 20 and 200.'],
    'lt' => [['systolic_pressure' => 120, 'diastolic_pressure' => 130], 'vital_signs.diastolic_pressure', 'The vital signs.diastolic pressure field must be less than 120.'],
    'required_with diastolic' => [['systolic_pressure' => 120], 'vital_signs.diastolic_pressure', 'The vital signs.diastolic pressure field is required when vital signs.systolic pressure is present.'],
    'required_with systolic' => [['diastolic_pressure' => 80], 'vital_signs.systolic_pressure', 'The vital signs.systolic pressure field is required when vital signs.diastolic pressure is present.'],
    'between heart rate' => [['heart_rate' => 300], 'vital_signs.heart_rate', 'The vital signs.heart rate field must be between 20 and 250.'],
    'between temperature' => [['temperature' => 50], 'vital_signs.temperature', 'The vital signs.temperature field must be between 30 and 45.'],
    'decimal temperature' => [['temperature' => 36.55], 'vital_signs.temperature', 'The vital signs.temperature field must have 0-1 decimal places.'],
    'numeric temperature' => [['temperature' => 'hot'], 'vital_signs.temperature', 'The vital signs.temperature field must be a number.'],
    'between oxygen' => [['oxygen_saturation' => 101], 'vital_signs.oxygen_saturation', 'The vital signs.oxygen saturation field must be between 50 and 100.'],
    'between respiratory' => [['respiratory_rate' => 2], 'vital_signs.respiratory_rate', 'The vital signs.respiratory rate field must be between 4 and 80.'],
    'between glucose' => [['blood_glucose' => 5], 'vital_signs.blood_glucose', 'The vital signs.blood glucose field must be between 10 and 1500.'],
    'integer heart rate' => [['heart_rate' => 72.5], 'vital_signs.heart_rate', 'The vital signs.heart rate field must be an integer.'],
]);

it('reports only the missing systolic when just the diastolic is sent', function () {
    $response = $this->actingAs($this->nurse)
        ->postJson($this->url, noteBody(['vital_signs' => ['diastolic_pressure' => 80]]))
        ->assertStatus(422);

    expect(array_keys($response->json('errors')))->toBe(['vital_signs.systolic_pressure']);
});

it('rejects vital signs sent as a scalar', function () {
    $this->actingAs($this->nurse)
        ->postJson($this->url, noteBody(['vital_signs' => 'x']))
        ->assertStatus(422)
        ->assertJsonValidationErrors('vital_signs');
});

it('rolls back the note when the vital sign insert fails', function () {
    Event::fake([RecordModified::class, RecordAccessed::class]);
    VitalSign::creating(fn () => throw new RuntimeException('boom'));

    $this->withoutExceptionHandling();
    expect(fn () => $this->actingAs($this->nurse)->postJson($this->url, noteBody(['vital_signs' => $this->vitals])))
        ->toThrow(RuntimeException::class);

    expect(NursingNote::count())->toBe(0);
    Event::assertNotDispatched(RecordModified::class);
    Event::assertNotDispatched(RecordAccessed::class);
});

it('audits note and vital sign creation with the row id', function () {
    Event::fake([RecordModified::class, RecordAccessed::class]);

    $this->actingAs($this->nurse)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->assertCreated();

    $vital = VitalSign::first();
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === NursingNote::class && $e->action === 'create');
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === VitalSign::class
        && $e->modelId === (string) $vital->id && $e->residentId === (string) $this->resident->id && $e->action === 'create');
});

it('leaves measurements untouched when vital_signs is absent from the PUT', function () {
    $note = $this->actingAs($this->nurse)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->json('data');

    $this->putJson("{$this->url}/{$note['id']}", ['note' => 'Changed'])
        ->assertOk()
        ->assertJsonPath('data.vital_signs_status', 'recorded')
        ->assertJsonPath('data.vital_signs.heart_rate', 72);
});

it('keeps the original author when the same measurement is sent again', function () {
    $note = $this->actingAs($this->caregiver)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->json('data');

    Event::fake([RecordModified::class]);
    $this->actingAs($this->nurse)
        ->putJson("{$this->url}/{$note['id']}", ['note' => 'Only the text changed', 'vital_signs' => $this->vitals])
        ->assertOk()
        ->assertJsonPath('data.vital_signs.heart_rate', 72);

    expect(VitalSign::first()->recorded_by)->toBe($this->caregiver->id);
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === NursingNote::class && $e->action === 'update');
    Event::assertNotDispatched(RecordModified::class, fn ($e) => $e->modelClass === VitalSign::class);
});

it('updates the author when a measurement value changes', function () {
    $note = $this->actingAs($this->caregiver)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->json('data');

    $this->actingAs($this->nurse)
        ->putJson("{$this->url}/{$note['id']}", ['vital_signs' => ['heart_rate' => 80] + $this->vitals])
        ->assertOk();

    expect(VitalSign::first()->recorded_by)->toBe($this->nurse->id)
        ->and(VitalSign::first()->heart_rate)->toBe(80);
});

it('updates the row as a whole and follows recorded_at', function () {
    $note = $this->actingAs($this->nurse)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->json('data');
    $yesterday = now()->subDay()->toDateString();

    $this->putJson("{$this->url}/{$note['id']}", ['recorded_at' => $yesterday, 'vital_signs' => ['heart_rate' => 60]])
        ->assertOk()
        ->assertJsonPath('data.vital_signs.heart_rate', 60)
        ->assertJsonPath('data.vital_signs.temperature', null);

    expect(VitalSign::count())->toBe(1)
        ->and(VitalSign::first()->measured_at->toDateString())->toBe($yesterday);

    $this->putJson("{$this->url}/{$note['id']}", ['recorded_at' => now()->toDateString()])->assertOk();
    expect(VitalSign::first()->measured_at->toDateString())->toBe(now()->toDateString())
        ->and(VitalSign::first()->heart_rate)->toBe(60);
});

it('creates a row when updating a note that had none', function () {
    $note = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'author_id' => $this->nurse->id]);

    $this->actingAs($this->nurse)->putJson("{$this->url}/{$note->id}", ['vital_signs' => $this->vitals])
        ->assertOk()->assertJsonPath('data.vital_signs_status', 'recorded');
});

it('removes, restores and keeps a single row with coherent audit events', function (mixed $removal) {
    $note = $this->actingAs($this->nurse)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->json('data');
    Event::fake([RecordModified::class]);

    $this->putJson("{$this->url}/{$note['id']}", ['vital_signs' => $removal])
        ->assertOk()
        ->assertJsonPath('data.vital_signs', null)
        ->assertJsonPath('data.vital_signs_status', 'removed');
    expect(VitalSign::count())->toBe(0)->and(VitalSign::withTrashed()->count())->toBe(1);

    $this->putJson("{$this->url}/{$note['id']}", ['vital_signs' => ['heart_rate' => 88]])
        ->assertOk()
        ->assertJsonPath('data.vital_signs_status', 'recorded')
        ->assertJsonPath('data.vital_signs.heart_rate', 88)
        ->assertJsonPath('data.vital_signs.temperature', null);

    expect(VitalSign::withTrashed()->count())->toBe(1)->and(VitalSign::first()->deleted_at)->toBeNull();

    $vitalId = VitalSign::first()->id;
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === VitalSign::class && $e->modelId === (string) $vitalId && $e->action === 'delete');
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === VitalSign::class && $e->modelId === (string) $vitalId && $e->action === 'create');
})->with([[null], [[]]]);

it('deletes the vital sign row together with the note', function () {
    $note = $this->actingAs($this->nurse)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->json('data');
    $vitalId = VitalSign::first()->id;
    Event::fake([RecordModified::class]);

    $this->deleteJson("{$this->url}/{$note['id']}")->assertOk();

    expect(VitalSign::count())->toBe(0)->and(VitalSign::withTrashed()->count())->toBe(1);
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === VitalSign::class && $e->modelId === (string) $vitalId && $e->action === 'delete');
    Event::assertDispatched(RecordModified::class, fn ($e) => $e->modelClass === NursingNote::class && $e->action === 'delete');
});

it('follows the nursing note policy for writes', function () {
    $note = $this->actingAs($this->caregiver)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->assertCreated()->json('data');

    $this->putJson("{$this->url}/{$note['id']}", ['vital_signs' => ['heart_rate' => 60]])->assertForbidden();
    $this->deleteJson("{$this->url}/{$note['id']}")->assertForbidden();
    expect(VitalSign::first()->heart_rate)->toBe(72);
});

it('denies cross-facility writes', function () {
    $other = User::factory()->withRole('nurse')->create(['facility_id' => Facility::factory()->create()->id]);

    $this->actingAs($other)->postJson($this->url, noteBody(['vital_signs' => $this->vitals]))->assertForbidden();
    expect(VitalSign::count())->toBe(0);
});

it('answers 404 and touches nothing when the note was deleted mid-flight', function () {
    $note = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'author_id' => $this->nurse->id]);
    $vital = VitalSign::factory()->create(['resident_id' => $this->resident->id, 'nursing_note_id' => $note->id]);
    $stale = NursingNote::find($note->id);
    $note->delete();

    $service = app(NursingNoteWriteService::class);
    foreach ([
        fn () => $service->update($this->resident, $stale, $this->nurse, ['vital_signs' => null]),
        fn () => $service->delete($this->resident, $stale, $this->nurse),
    ] as $call) {
        try {
            $call();
            $this->fail('Expected 404');
        } catch (HttpException $e) {
            expect($e->getStatusCode())->toBe(404);
        }
    }
    expect($vital->fresh()->deleted_at)->toBeNull();
});

it('keeps the nursing note text untouched by vital signs', function () {
    $text = "[SINAIS_VITAIS]\nFC: 72\n[/SINAIS_VITAIS]\nText";
    $note = $this->actingAs($this->nurse)->postJson($this->url, noteBody(['note' => $text, 'vital_signs' => ['heart_rate' => 72]]))->json('data');
    $this->putJson("{$this->url}/{$note['id']}", ['vital_signs' => null])->assertOk()->assertJsonPath('data.note', $text);
});

it('lists notes with vital_signs_status and a constant number of queries', function () {
    $count = function () {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $response = $this->actingAs($this->nurse)->getJson($this->url)->assertOk();

        return [count(DB::getQueryLog()), $response];
    };

    $recorded = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'recorded_at' => now()]);
    VitalSign::factory()->create(['resident_id' => $this->resident->id, 'nursing_note_id' => $recorded->id]);
    $count(); // warm up permission caches
    [$few] = $count();

    foreach (range(1, 5) as $i) {
        $n = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id]);
        VitalSign::factory()->create(['resident_id' => $this->resident->id, 'nursing_note_id' => $n->id]);
    }
    $removed = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'recorded_at' => now()->subDays(2)]);
    VitalSign::factory()->create(['resident_id' => $this->resident->id, 'nursing_note_id' => $removed->id])->delete();
    $none = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id, 'recorded_at' => now()->subDays(3)]);

    [$many, $response] = $count();
    expect($many)->toBe($few);

    $byId = collect($response->json('data'))->keyBy('id');
    expect($byId[$removed->id]['vital_signs_status'])->toBe('removed')
        ->and($byId[$removed->id]['vital_signs'])->toBeNull()
        ->and($byId[$none->id]['vital_signs_status'])->toBe('none')
        ->and($byId[$none->id]['vital_signs'])->toBeNull()
        ->and($byId[$recorded->id]['vital_signs_status'])->toBe('recorded');
});

it('omits vital_signs from the resource when the relation is not loaded', function () {
    $note = NursingNote::factory()->create(['resident_id' => $this->resident->id, 'author_id' => $this->nurse->id]);
    $json = (new NursingNoteResource($note))->resolve();

    expect($json)->not->toHaveKey('vital_signs')->not->toHaveKey('vital_signs_status');
});
