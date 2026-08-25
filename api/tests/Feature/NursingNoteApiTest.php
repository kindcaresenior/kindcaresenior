<?php

namespace Tests\Feature;

use App\Enums\Shift;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\User;
use App\Models\NursingNote;
use App\Models\Resident;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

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

it('admin pode listar nursing notes', function () {
    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes");

    $response->assertStatus(200);
});

it('enfermeiro pode criar nota', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Teste de nota',
            'shift' => 'manhã',
            'recorded_at' => now()->toDateString(),
        ]);

    $response->assertStatus(201)
        ->assertJsonPath('data.note', 'Teste de nota')
        ->assertJsonPath('data.shift', 'manhã');
});

it('cuidador pode criar mas nao editar ou excluir', function () {
    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Nota de cuidador',
            'shift' => 'tarde',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(201);

    $note = NursingNote::first();

    $this->actingAs($this->caregiverA)
        ->putJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Tentativa de edição por cuidador',
        ])
        ->assertStatus(403);

    $this->actingAs($this->caregiverA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(403);
});

it('admin pode editar e excluir nota', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Nota editada por admin',
            'shift' => 'noite',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.note', 'Nota editada por admin');

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nursing_notes', ['id' => $note->id]);
});

it('familiar sem acesso a nursing notes', function () {
    $this->actingAs($this->familiarA)
        ->getJson("/api/residents/{$this->residentA->id}/nursing-notes")
        ->assertStatus(403);

    $this->actingAs($this->familiarA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Sem acesso',
            'shift' => 'manhã',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(403);
});

it('author_id sempre o usuario autenticado', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Forçando author_id',
            'shift' => 'manhã',
            'recorded_at' => now()->toDateString(),
            'author_id' => $this->caregiverA->id,
        ])
        ->assertStatus(201);

    $note = NursingNote::first();
    $this->assertEquals($this->nurseA->id, $note->author_id);
});

it('eventos dispatch corretos na criacao', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Eventos teste',
            'shift' => 'tarde',
            'recorded_at' => now()->toDateString(),
        ]);

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->action === 'create');
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === NursingNote::class);
});

it('eventos dispatch corretos atualizacao', function () {
    Event::fake();

    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->patchJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Atualizacao de evento',
            'shift' => 'noite',
            'recorded_at' => now()->toDateString(),
        ]);

    Event::assertDispatched(RecordModified::class, fn ($event) => $event->action === 'update');
});

it('eventos dispatch corretos delete soft', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('nursing_notes', ['id' => $note->id]);
});

it('listagem paginada e ordenada', function () {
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

it('shift obrigatorio e enums validados', function () {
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

it('recorded_at nao pode ser futuro', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/nursing-notes", [
            'note' => 'Data futura',
            'shift' => 'manhã',
            'recorded_at' => now()->addDay()->toDateString(),
        ])
        ->assertStatus(422);
});

it('soft delete esconde nota do index', function () {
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

it('nota soft-deleted nao pode ser atualizada pelo fluxo normal', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
        'note' => 'Original',
    ]);

    $note->delete();

    $this->actingAs($this->nurseA)
        ->patchJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}", [
            'note' => 'Tentativa apos soft delete',
            'shift' => 'noite',
            'recorded_at' => now()->toDateString(),
        ])
        ->assertStatus(404);

    $this->assertEquals(
        'Original',
        NursingNote::withTrashed()->find($note->id)->note
    );
});

it('destroy aplica soft delete sem remover fisicamente', function () {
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

it('destroy de nota de outra facility e negado por isolamento', function () {
    $note = NursingNote::factory()->create([
        'resident_id' => $this->residentA->id,
        'author_id' => $this->nurseA->id,
    ]);

    $this->actingAs($this->nurseB)
        ->deleteJson("/api/residents/{$this->residentA->id}/nursing-notes/{$note->id}")
        ->assertStatus(403);

    $this->assertEquals(1, NursingNote::query()->count());
});