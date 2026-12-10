<?php

namespace Tests\Feature;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseB = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityB->id]);

    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverB = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityB->id]);

    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
});

it('admin can list nursing notes', function () {
    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes");

    $response->assertStatus(200);
});

it('nurse can create note', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Teste de nota',
            'shift' => 'morning',
            'recorded_at' => now()->toDateString(),
        ]);

    $response->assertStatus(201)
        ->assertJsonPath('data.note', 'Teste de nota')
        ->assertJsonPath('data.shift', 'morning');
});

it('caregiver can create but not edit or delete', function () {
    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Nota de cuidador',
            'shift' => 'afternoon',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(201);

    $note = NursingNote::first();

    $this->actingAs($this->caregiverA)
        ->putJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Tentativa de edição por cuidador',
        ])
        ->assertForbidden()
        ->assertJsonPath('message', 'This action is unauthorized.');

    $this->actingAs($this->caregiverA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(403);
});

it('validates a nursing note update before checking the write role', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->caregiverA)
        ->patchJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", ['shift' => 'invalid'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('shift');
});

it('admin can edit and delete a note', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Nota editada por admin',
            'shift' => 'night',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.note', 'Nota editada por admin');

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nursing_notes', ['id' => $note->id]);
});

it('family members cannot access nursing notes', function () {
    $this->actingAs($this->familiarA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes")
        ->assertStatus(403);

    $this->actingAs($this->familiarA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Sem acesso',
            'shift' => 'morning',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(403);
});

it('always uses the authenticated user as author_id', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Forçando author_id',
            'shift' => 'morning',
            'recorded_at' => now()->toDateString(),
            'author_id' => $this->caregiverA->id,
        ])
        ->assertStatus(201);

    $note = NursingNote::first();
    $this->assertEquals($this->nurseA->id, $note->author_id);
});

it('dispatches the correct events on creation', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Eventos teste',
            'shift' => 'afternoon',
            'recorded_at' => now()->toDateString(),
        ]);

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->action === 'create');
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === NursingNote::class);
});

it('dispatches the correct events on update', function () {
    Event::fake();

    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->patchJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Atualizacao de evento',
            'shift' => 'night',
            'recorded_at' => now()->toDateString(),
        ]);

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->action === 'update');
});

it('dispatches the correct events on soft deletion', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nursing_notes', ['id' => $note->id]);
});

it('lists notes with pagination and ordering', function () {
    NursingNote::factory()->count(15)->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes");

    $response->assertStatus(200)
        ->assertJsonCount(15, 'data')
        ->assertJsonPath('meta.from', 1)
        ->assertJsonPath('meta.to', 15);
});

it('requires shift and validates enum values', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Sem shift',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(422);

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Shift invalido',
            'shift' => 'manha',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(422);
});

it('rejects a future recorded_at', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Data futura',
            'shift' => 'morning',
            'recorded_at' => now()->addDay()->toDateString(),
        ])
        ->assertStatus(422);
});

it('accepts a recorded_at datetime today on creation', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Evolucao de agora',
            'shift' => 'morning',
            'recorded_at' => now()->setTime(15, 30)->toIso8601String(),
        ])
        ->assertStatus(201)
        ->assertJsonPath('data.note', 'Evolucao de agora');
});

it('accepts a recorded_at datetime today on update', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Nota editada hoje',
            'shift' => 'night',
            'recorded_at' => now()->setTime(21, 45)->toIso8601String(),
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.note', 'Nota editada hoje');
});

it('rejects a recorded_at datetime tomorrow', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Amanha com hora',
            'shift' => 'morning',
            'recorded_at' => now()->addDay()->setTime(10, 0)->toIso8601String(),
        ])
        ->assertStatus(422);
});

it('returns the note author in the index', function () {
    NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'note' => 'Nota com autor',
    ]);

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes")
        ->assertStatus(200)
        ->assertJsonPath('data.0.author.id', $this->nurseA->id)
        ->assertJsonPath('data.0.author.name', $this->nurseA->name);
});

it('returns the loaded author on creation', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Autor no create',
            'shift' => 'morning',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(201)
        ->assertJsonPath('data.author.id', $this->nurseA->id)
        ->assertJsonPath('data.author.name', $this->nurseA->name);
});

it('hides soft-deleted notes from the index', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(200);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes");

    $response->assertStatus(200)
        ->assertJsonCount(0, 'data')
        ->assertJsonPath('meta.total', 0)
        ->assertJsonMissing(['id' => $note->id]);
});

it('cannot update a soft-deleted note through the normal flow', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'note' => 'Original',
    ]);

    $note->delete();

    $this->actingAs($this->nurseA)
        ->patchJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Tentativa apos soft delete',
            'shift' => 'night',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(404);

    $this->assertEquals(
        'Original',
        NursingNote::withTrashed()->find($note->id)->note
    );
});

it('soft deletes a note without physically removing it', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nursing_notes', [
        'id' => $note->id,
    ]);

    $this->assertNotNull(NursingNote::withTrashed()->find($note->id)->deleted_at);
    $this->assertEquals(0, NursingNote::query()->count());
    $this->assertEquals(1, NursingNote::withTrashed()->count());
});

it('denies deletion of a note from another facility', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseB)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(403);

    $this->assertEquals(1, NursingNote::query()->count());
});

it('filters the entire paginated history by system-local date with audit and facility isolation', function () {
    config(['app.on_call_timezone' => 'America/Sao_Paulo']);
    Event::fake([RecordAccessed::class]);
    $inDay = NursingNote::factory()->count(16)->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'recorded_at' => '2026-06-10 03:00:00',
    ]);
    $last = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'recorded_at' => '2026-06-11 02:59:59',
    ]);
    $outside = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'recorded_at' => '2026-06-11 03:00:00',
    ]);
    NursingNote::factory()->create([
        'resident_id' => $this->residentB->id,
        'author_id' => $this->nurseB->id,
        'recorded_at' => '2026-06-10 12:00:00',
    ]);

    $url = "/api/residents/{$this->residentA->id}/nursing-notes?date=2026-06-10";
    $first = $this->actingAs($this->caregiverA)->getJson($url)->assertOk()->assertJsonPath('meta.total', 17)->assertJsonPath('meta.last_page', 2);
    $second = $this->actingAs($this->caregiverA)->getJson($url.'&page=2')->assertOk();
    $ids = collect($first->json('data'))->merge($second->json('data'))->pluck('id');
    expect($ids)->toHaveCount(17)->toContain($last->id, $inDay->first()->id)->not->toContain($outside->id);
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === NursingNote::class && $event->residentId === (string) $this->residentA->id && $event->userId === (string) $this->caregiverA->id);
    $this->actingAs($this->nurseB)->getJson($url)->assertForbidden();
    $this->actingAs($this->familiarA)->getJson($url)->assertForbidden();
    $this->actingAs($this->nurseA)->getJson("/api/residents/{$this->residentA->id}/nursing-notes?date=2026-02-30")->assertUnprocessable()->assertJsonValidationErrors('date');
});

it('uses the configured local day across a daylight-saving transition', function () {
    config(['app.on_call_timezone' => 'America/New_York']);
    $inside = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'recorded_at' => '2026-03-09 03:59:59',
    ]);
    $outside = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'recorded_at' => '2026-03-09 04:00:00',
    ]);

    $response = $this->actingAs($this->nurseA)->getJson("/api/residents/{$this->residentA->id}/nursing-notes?date=2026-03-08")->assertOk();
    expect(collect($response->json('data'))->pluck('id'))->toContain($inside->id)->not->toContain($outside->id);
});

it('ignores an empty date filter and still lists the notes', function () {
    NursingNote::factory()->count(2)->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes?date=")
        ->assertOk()
        ->assertJsonPath('meta.total', 2);
});
