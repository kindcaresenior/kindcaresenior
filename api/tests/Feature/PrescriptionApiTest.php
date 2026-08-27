<?php

use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->medicationA = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->medicationB = Medication::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);
});

it('admin de facility A lista prescrições do residente da facility A', function () {
    Prescription::factory()->count(3)->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(200)
        ->assertJsonCount(3, 'data');
});

it('enfermeiro de facility A lista prescrições do residente da facility A', function () {
    Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(200);
});

it('cuidador de facility A lista prescrições do residente da facility A', function () {
    Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(200);
});

it('familiar de facility A NÃO lista prescrições (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(403);
});

it('admin de facility A NÃO lista prescrições de residente da facility B (isolamento)', function () {
    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentB->id}/prescriptions");

    $response->assertStatus(403);
});

it('admin de facility A cria prescrição válida', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00', '20:00'],
        'start_date' => now()->format('Y-m-d'),
        'prescribing_doctor' => 'Dr. João',
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'dosage' => '50mg',
            'resident_id' => $this->residentA->id,
            'medication_id' => $this->medicationA->id,
        ]);
});

it('enfermeiro de facility A cria prescrição válida', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '10 UI',
        'route' => PrescriptionRoute::Subcutaneous->value,
        'frequency_times' => ['06:00', '18:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'dosage' => '10 UI',
            'resident_id' => $this->residentA->id,
            'medication_id' => $this->medicationA->id,
        ]);
});

it('cuidador de facility A NÃO cria prescrição (403)', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(403);
});

it('familiar de facility A NÃO cria prescrição (403)', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->familiar)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(403);
});

it('author_id é sempre o usuário autenticado', function () {
    $otherUser = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);

    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
        'author_id' => $otherUser->id,
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(201);

    $id = $response->json('data.id');

    $this->assertDatabaseHas('prescriptions', [
        'id' => $id,
        'author_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
    ]);
    $this->assertDatabaseMissing('prescriptions', [
        'id' => $id,
        'author_id' => $otherUser->id,
    ]);
});

it('rejeita prescrição com residente e medicamento de facilities diferentes (422)', function () {
    $payload = [
        'medication_id' => $this->medicationB->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('rejeita end_date anterior a start_date (422)', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->addDays(10)->format('Y-m-d'),
        'end_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['end_date']);
});

it('campos obrigatórios ausentes retornam 422', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", []);

    $response->assertStatus(422);
});

it('dosage é obrigatório', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['dosage']);
});

it('frequency_times deve ser array não vazio', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => [],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['frequency_times']);
});

it('frequency_times deve ter formato HH:MM válido', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['25:00', '08:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['frequency_times.0']);
});

it('route inválido é rejeitado (422)', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => 'invalida',
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['route']);
});

it('status inválido é rejeitado (422)', function () {
    $payload = [
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
        'route' => PrescriptionRoute::Oral->value,
        'frequency_times' => ['08:00'],
        'start_date' => now()->format('Y-m-d'),
        'status' => 'inexistente',
    ];

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['status']);
});

it('admin de facility A atualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $payload = [
        'dosage' => '100mg',
        'status' => PrescriptionStatus::Suspended->value,
    ];

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", $payload);

    $response->assertStatus(200)
        ->assertJsonFragment(['dosage' => '100mg', 'status' => PrescriptionStatus::Suspended->value]);
});

it('enfermeiro de facility A atualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $payload = ['dosage' => '75mg'];

    $response = $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", $payload);

    $response->assertStatus(200)->assertJsonFragment(['dosage' => '75mg']);
});

it('cuidador NÃO atualiza prescrição (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $payload = ['dosage' => 'Hackeado'];

    $response = $this->actingAs($this->caregiverA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", $payload);

    $response->assertStatus(403);
});

it('familiar NÃO atualiza prescrição (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $payload = ['dosage' => 'Hackeado'];

    $response = $this->actingAs($this->familiar)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", $payload);

    $response->assertStatus(403);
});

it('admin de facility A NÃO atualiza prescrição de residente da facility B (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $payload = ['dosage' => 'Hacked'];

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}", $payload);

    $response->assertStatus(403);
});

it('admin de facility A soft delete de prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(200);

    $this->assertSoftDeleted('prescriptions', ['id' => $prescription->id]);
});

it('enfermeiro pode soft delete', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(200);

    $this->assertSoftDeleted('prescriptions', ['id' => $prescription->id]);
});

it('cuidador NÃO pode soft delete (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('familiar NÃO pode soft delete (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin de facility A NÃO exclui prescrição de residente da facility B (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('suporta PATCH além de PUT', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'dosage' => 'Atualizado via PATCH',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.dosage', 'Atualizado via PATCH');
});

it('update valida facility ao trocar medication_id', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $payload = ['medication_id' => $this->medicationB->id];

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", $payload);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('dispara RecordAccessed na listagem', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === Prescription::class
            && $event->action === 'view'
            && $event->residentId == $this->residentA->id;
    });
});

it('dispara RecordModified create', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", [
            'medication_id' => $this->medicationA->id,
            'dosage' => '50mg',
            'route' => PrescriptionRoute::Oral->value,
            'frequency_times' => ['08:00'],
            'start_date' => now()->format('Y-m-d'),
        ]);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelClass === Prescription::class;
    });
});

it('dispara RecordModified update', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'dosage' => 'Nova dosagem',
        ]);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($prescription) {
        return $event->action === 'update'
            && $event->modelId == $prescription->id;
    });
});

it('dispara RecordModified delete', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);
    Event::fake();

    $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($prescription) {
        return $event->action === 'delete'
            && $event->modelId == $prescription->id;
    });
});

it('soft delete não remove do banco', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('prescriptions', ['id' => $prescription->id]);
});
