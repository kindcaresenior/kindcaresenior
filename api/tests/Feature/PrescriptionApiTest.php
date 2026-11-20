<?php

use App\Enums\MedicationScheduleStatus;
use App\Enums\MedicationStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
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
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);

    $this->medicationA = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->medicationB = Medication::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->validFixedPayload = function (int $medicationId, array $overrides = []): array {
        return array_merge([
            'medication_id' => $medicationId,
            'dosage' => '50mg',
            'route' => PrescriptionRoute::Oral->value,
            'frequency_type' => PrescriptionFrequencyType::Fixed->value,
            'interval_hours' => 8,
            'first_dose_time' => '08:00',
            'start_date' => now()->format('Y-m-d'),
        ], $overrides);
    };

    $this->activeSos = function (int $residentId, int $medicationId) {
        return Prescription::factory()->sos()->create([
            'resident_id' => $residentId,
            'medication_id' => $medicationId,
            'status' => PrescriptionStatus::Active->value,
        ]);
    };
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

it('admin de facility A visualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'dosage' => '50mg',
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(200)
        ->assertJsonFragment([
            'id' => $prescription->id,
            'resident_id' => $this->residentA->id,
            'medication_id' => $this->medicationA->id,
            'dosage' => '50mg',
        ])
        ->assertJsonPath('data.medication.id', $this->medicationA->id)
        ->assertJsonPath('data.medication.name', $this->medicationA->name)
        ->assertJsonPath('data.resident.id', $this->residentA->id)
        ->assertJsonPath('data.resident.name', $this->residentA->name);
});

it('enfermeiro de facility A visualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);
});

it('cuidador de facility A visualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->caregiverA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);
});

it('familiar de facility A NÃO visualiza prescrição (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin de facility A NÃO visualiza prescrição de residente da facility B (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('retorna 404 quando a prescrição visualizada não pertence ao residente da URL', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(404);
});

it('dispara RecordAccessed na visualização de prescrição', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) use ($prescription) {
        return $event->modelClass === Prescription::class
            && $event->modelId == $prescription->id
            && $event->action === 'view'
            && $event->residentId == $this->residentA->id;
    });
});

it('admin de facility A cria prescrição fixa válida e o sistema calcula frequency_times', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'dosage' => '50mg',
            'resident_id' => $this->residentA->id,
            'medication_id' => $this->medicationA->id,
            'frequency_type' => PrescriptionFrequencyType::Fixed->value,
            'interval_hours' => 8,
        ]);

    $prescription = Prescription::find($response->json('data.id'));

    expect($prescription->frequency_times)->toBe(['08:00', '16:00', '00:00'])
        ->and($prescription->author_id)->toBe($this->adminA->id);
});

it('enfermeiro de facility A cria prescrição fixa válida', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'dosage' => '10 UI',
            'route' => PrescriptionRoute::Subcutaneous->value,
            'interval_hours' => 12,
            'first_dose_time' => '06:00',
        ]));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'dosage' => '10 UI',
            'resident_id' => $this->residentA->id,
            'medication_id' => $this->medicationA->id,
        ]);

    $prescription = Prescription::find($response->json('data.id'));

    expect($prescription->frequency_times)->toBe(['06:00', '18:00']);
});

it('cria prescrição SOS e zera os campos de frequência derivados', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'interval_hours' => null,
            'first_dose_time' => null,
            'dosage' => 'Dipirona 1g'],
        ));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'interval_hours' => null,
            'first_dose_time' => null,
            'frequency_times' => null,
        ]);

    $prescription = Prescription::find($response->json('data.id'));

    expect($prescription->interval_hours)->toBeNull()
        ->and($prescription->first_dose_time)->toBeNull()
        ->and($prescription->frequency_times)->toBeNull();
});

it('cuidador de facility A NÃO cria prescrição (403)', function () {
    $response = $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

    $response->assertStatus(403);
});

it('familiar de facility A NÃO cria prescrição (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

    $response->assertStatus(403);
});

it('author_id e frequency_times são proibidos no payload (422)', function () {
    $otherUser = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'author_id' => $otherUser->id,
            'frequency_times' => ['08:00', '20:00'],
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['author_id', 'frequency_times']);
});

it('rejeita prescrição com residente e medicamento de facilities diferentes (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationB->id));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('rejeita end_date anterior a start_date (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'start_date' => now()->addDays(10)->format('Y-m-d'),
            'end_date' => now()->format('Y-m-d'),
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['end_date']);
});

it('campos obrigatórios ausentes retornam 422', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", []);

    $response->assertStatus(422);
});

it('dosage é obrigatório', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'dosage' => null,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['dosage']);
});

it('interval_hours inválido é rejeitado (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'interval_hours' => 3,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['interval_hours']);
});

it('interval_hours é obrigatório para prescrição fixa (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'interval_hours' => null,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['interval_hours']);
});

it('cria prescrição fixa com intervalo de 48h (dias alternados) e calcula frequency_times', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'interval_hours' => 48,
            'first_dose_time' => '08:00',
        ]));

    $response->assertStatus(201)
        ->assertJsonFragment([
            'frequency_type' => PrescriptionFrequencyType::Fixed->value,
            'interval_hours' => 48,
            'first_dose_time' => '08:00',
            'frequency_times' => ['08:00'],
        ]);

    $prescription = Prescription::find($response->json('data.id'));

    expect($prescription->interval_hours)->toBe(48)
        ->and($prescription->frequency_times)->toBe(['08:00']);
});

it('interval_hours não pode ser enviado em prescrição SOS (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'interval_hours' => 8,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['interval_hours']);
});

it('first_dose_time não pode ser enviado em prescrição SOS (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'first_dose_time' => '08:00',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['first_dose_time']);
});

it('first_dose_time deve ter formato HH:MM válido', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'first_dose_time' => '25:00',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['first_dose_time']);
});

it('frequency_times enviado pelo cliente é rejeitado (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_times' => ['08:00', '20:00'],
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['frequency_times']);
});

it('route inválido é rejeitado (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'route' => 'invalida',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['route']);
});

it('status inválido é rejeitado (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'status' => 'inexistente',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['status']);
});

it('admin de facility A atualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'dosage' => '100mg',
            'status' => PrescriptionStatus::Suspended->value,
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment(['dosage' => '100mg', 'status' => PrescriptionStatus::Suspended->value]);
});

it('show devolve first_dose_time em formato H:i mesmo quando armazenado com segundos', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'first_dose_time' => '15:00:00',
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(200)
        ->assertJsonPath('data.first_dose_time', '15:00');
});

it('update normaliza first_dose_time com segundos para H:i', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => PrescriptionFrequencyType::Fixed->value,
        'interval_hours' => 8,
        'first_dose_time' => '08:00',
    ]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'first_dose_time' => '15:00:00',
        ])
        ->assertStatus(200)
        ->assertJsonFragment(['first_dose_time' => '15:00']);

    $this->assertDatabaseHas('prescriptions', [
        'id' => $prescription->id,
        'first_dose_time' => '15:00',
    ]);
});

it('store normaliza first_dose_time com segundos para H:i', function () {
    $response = $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", [
            'medication_id' => $this->medicationA->id,
            'dosage' => '50mg',
            'route' => PrescriptionRoute::Oral->value,
            'frequency_type' => PrescriptionFrequencyType::Fixed->value,
            'interval_hours' => 8,
            'first_dose_time' => '08:00:00',
            'start_date' => '2026-09-05',
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment(['first_dose_time' => '08:00']);

    $this->assertDatabaseHas('prescriptions', [
        'id' => $response->json('data.id'),
        'first_dose_time' => '08:00',
    ]);
});

it('enfermeiro de facility A atualiza prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => '75mg']);

    $response->assertStatus(200)->assertJsonFragment(['dosage' => '75mg']);
});

it('update recalcula frequency_times quando o intervalo muda', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'interval_hours' => 24,
            'first_dose_time' => '09:00',
        ])
        ->assertStatus(200);

    expect($prescription->refresh()->frequency_times)->toBe(['09:00']);
});

it('update converte fixa em SOS e zera os campos derivados', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
        ])
        ->assertStatus(200);

    $prescription->refresh();

    expect($prescription->interval_hours)->toBeNull()
        ->and($prescription->first_dose_time)->toBeNull()
        ->and($prescription->frequency_times)->toBeNull();
});

it('cuidador NÃO atualiza prescrição (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => 'Hackeado']);

    $response->assertStatus(403);
});

it('familiar NÃO atualiza prescrição (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => 'Hackeado']);

    $response->assertStatus(403);
});

it('admin de facility A NÃO atualiza prescrição de residente da facility B (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}", ['dosage' => 'Hacked']);

    $response->assertStatus(403);
});

it('update valida facility ao trocar medication_id', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'medication_id' => $this->medicationB->id,
        ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('suporta PATCH além de PUT', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'dosage' => 'Atualizado via PATCH',
        ])
        ->assertStatus(200)
        ->assertJsonPath('data.dosage', 'Atualizado via PATCH');
});

it('admin de facility A soft delete de prescrição da facility A', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);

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

it('admin de facility A administra PRN de prescrição SOS ativa', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn", [
            'notes' => 'Dor aguda pós-cirúrgica.',
        ]);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'prescription_id' => $prescription->id,
            'resident_id' => $this->residentA->id,
            'medication_id' => $this->medicationA->id,
            'status' => MedicationScheduleStatus::Administered->value,
            'notes' => 'Dor aguda pós-cirúrgica.',
        ]);

    $this->assertDatabaseHas('medication_schedules', [
        'prescription_id' => $prescription->id,
        'status' => MedicationScheduleStatus::Administered->value,
        'administered_by' => $this->adminA->id,
        'notes' => 'Dor aguda pós-cirúrgica.',
    ]);

    $schedule = MedicationSchedule::find($response->json('data.id'));

    expect($schedule->scheduled_at)->not->toBeNull()
        ->and($schedule->administered_at)->not->toBeNull();
});

it('enfermeiro administra PRN', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn")
        ->assertStatus(201);
});

it('cuidador administra PRN', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn")
        ->assertStatus(201);
});

it('familiar NÃO administra PRN (403)', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $response = $this->actingAs($this->familiar)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(403);
});

it('admin de facility A NÃO administra PRN de residente da facility B (403)', function () {
    $prescription = ($this->activeSos)($this->residentB->id, $this->medicationB->id);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(403);
});

it('retorna 404 quando a prescrição não pertence ao residente da URL', function () {
    $prescription = ($this->activeSos)($this->residentB->id, $this->medicationB->id);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(404);
});

it('NÃO administra PRN em prescrição fixa (422)', function () {
    $prescription = Prescription::factory()->fixed()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'status' => PrescriptionStatus::Active->value,
    ]);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(422);
});

it('NÃO administra PRN em prescrição SOS suspensa (422)', function () {
    $prescription = Prescription::factory()->sos()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'status' => PrescriptionStatus::Suspended->value,
    ]);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(422);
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
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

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

it('dispara RecordModified create de MedicationSchedule na administração PRN', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn")
        ->assertStatus(201);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelClass === MedicationSchedule::class;
    });
});

// --- Same-day schedule synchronisation ---

it('cria hoje apenas as doses futuras ao criar uma prescrição fixa', function () {
    $this->travelTo(now()->setTime(10, 0));

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id))
        ->assertStatus(201);

    // 08:00 and 00:00 already passed today; only 16:00 is still ahead.
    $times = MedicationSchedule::orderBy('scheduled_at')->get()
        ->map(fn ($s) => $s->scheduled_at->format('H:i'))->all();

    expect($times)->toBe(['16:00']);
    expect(MedicationSchedule::where('status', MedicationScheduleStatus::Pending->value)->count())->toBe(1);
});

it('não cria doses ao criar prescrição SOS', function () {
    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", [
            'medication_id' => $this->medicationA->id,
            'dosage' => '500mg',
            'route' => PrescriptionRoute::Oral->value,
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'start_date' => now()->format('Y-m-d'),
        ])
        ->assertStatus(201);

    expect(MedicationSchedule::count())->toBe(0);
});

it('update reconcilia doses pendentes futuras e preserva o histórico', function () {
    $this->travelTo(now()->setTime(10, 0));

    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => PrescriptionFrequencyType::Fixed->value,
        'interval_hours' => 12,
        'first_dose_time' => '08:00',
        'frequency_times' => ['08:00', '20:00'],
        'start_date' => now()->toDateString(),
        'end_date' => null,
        'status' => PrescriptionStatus::Active->value,
    ]);

    $administered = MedicationSchedule::create([
        'prescription_id' => $prescription->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0),
        'status' => MedicationScheduleStatus::Administered->value,
        'administered_at' => now()->setTime(8, 5),
        'administered_by' => $this->nurseA->id,
    ]);
    $future = MedicationSchedule::create([
        'prescription_id' => $prescription->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(20, 0),
        'status' => MedicationScheduleStatus::Pending->value,
    ]);

    // New plan: once a day at 21:00.
    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'interval_hours' => 24,
            'first_dose_time' => '21:00',
        ])
        ->assertStatus(200);

    expect(MedicationSchedule::find($administered->id))->not->toBeNull();
    expect(MedicationSchedule::find($future->id))->toBeNull();

    $pending = MedicationSchedule::where('status', MedicationScheduleStatus::Pending->value)->get();
    expect($pending)->toHaveCount(1)
        ->and($pending->first()->scheduled_at->format('H:i'))->toBe('21:00');
});

it('update mantém o id das doses pendentes cujo horário não mudou', function () {
    $this->travelTo(now()->setTime(10, 0));

    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => PrescriptionFrequencyType::Fixed->value,
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'start_date' => now()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);
    $schedule = MedicationSchedule::create([
        'prescription_id' => $prescription->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(20, 0),
        'status' => MedicationScheduleStatus::Pending->value,
    ]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'instructions' => 'Take with food',
        ])
        ->assertStatus(200);

    expect(MedicationSchedule::pluck('id')->all())->toBe([$schedule->id]);
});

it('suspender a prescrição remove as doses pendentes futuras de hoje', function () {
    $this->travelTo(now()->setTime(10, 0));

    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => PrescriptionFrequencyType::Fixed->value,
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'start_date' => now()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);
    MedicationSchedule::create([
        'prescription_id' => $prescription->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(20, 0),
        'status' => MedicationScheduleStatus::Pending->value,
    ]);

    $this->actingAs($this->nurseA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'status' => PrescriptionStatus::Suspended->value,
        ])
        ->assertStatus(200);

    expect(MedicationSchedule::count())->toBe(0);
});

it('excluir a prescrição remove as doses pendentes futuras de hoje', function () {
    $this->travelTo(now()->setTime(10, 0));

    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'frequency_type' => PrescriptionFrequencyType::Fixed->value,
        'interval_hours' => 24,
        'first_dose_time' => '20:00',
        'frequency_times' => ['20:00'],
        'start_date' => now()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);
    MedicationSchedule::create([
        'prescription_id' => $prescription->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(20, 0),
        'status' => MedicationScheduleStatus::Pending->value,
    ]);

    $this->actingAs($this->nurseA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);

    expect(MedicationSchedule::count())->toBe(0);
});

// --- Medication eligibility ---

it('rejeita prescrição com medicamento descontinuado (422)', function () {
    $medication = Medication::factory()->discontinued()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($medication->id))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);

    expect(Prescription::count())->toBe(0);
});

it('rejeita prescrição com medicamento excluído (422)', function () {
    $medication = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $medication->delete();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($medication->id))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('update rejeita trocar para um medicamento descontinuado (422)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);
    $discontinued = Medication::factory()->discontinued()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'medication_id' => $discontinued->id,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);

    expect($prescription->refresh()->medication_id)->toBe($this->medicationA->id);
});

it('update aceita reenviar o medicamento atual mesmo depois de descontinuado', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);

    $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'medication_id' => $this->medicationA->id,
            'instructions' => 'Reviewed',
        ])
        ->assertStatus(200);
});
