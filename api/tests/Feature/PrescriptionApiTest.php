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
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    // These tests assume UTC wall-clock times; time zone behavior has its own tests.
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);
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

it('admin of facility A lists facility A resident prescriptions', function () {
    Prescription::factory()->count(3)->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(200)
        ->assertJsonCount(3, 'data');
});

it('nurse of facility A lists facility A resident prescriptions', function () {
    Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(200);
});

it('caregiver of facility A lists facility A resident prescriptions', function () {
    Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(200);
});

it('family member of facility A does NOT list prescriptions (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    $response->assertStatus(403);
});

it('admin of facility A does NOT list facility B resident prescriptions (isolation)', function () {
    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentB->id}/prescriptions");

    $response->assertStatus(403);
});

it('admin of facility A views facility A prescription', function () {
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

it('nurse of facility A views facility A prescription', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);
});

it('caregiver of facility A views facility A prescription', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->caregiverA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);
});

it('family member of facility A does NOT view prescription (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin of facility A does NOT view facility B resident prescription (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('returns 404 when viewed prescription does not belong to resident of URL', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertNotFound()->assertJsonPath('message', '');
});

it('dispatches RecordAccessed on prescription view', function () {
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

it('admin of facility A creates valid fixed prescription and system calculates frequency_times', function () {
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

it('nurse of facility A creates valid fixed prescription', function () {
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

it('creates SOS prescription and zeros derived frequency fields', function () {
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

it('caregiver of facility A does NOT create prescription (403)', function () {
    $response = $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

    $response->assertStatus(403);
});

it('family member of facility A does NOT create prescription (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

    $response->assertStatus(403);
});

it('author_id and frequency_times are prohibited in payload (422)', function () {
    $otherUser = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'author_id' => $otherUser->id,
            'frequency_times' => ['08:00', '20:00'],
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['author_id', 'frequency_times']);
});

it('rejects prescription with resident and medication from different facilities (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationB->id));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('rejects end_date before start_date (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'start_date' => now()->addDays(10)->format('Y-m-d'),
            'end_date' => now()->format('Y-m-d'),
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['end_date']);
});

it('missing required fields return 422', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", []);

    $response->assertStatus(422);
});

it('dosage is required', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'dosage' => null,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['dosage']);
});

it('invalid interval_hours rejected (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'interval_hours' => 3,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['interval_hours']);
});

it('interval_hours is required for fixed prescription (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'interval_hours' => null,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['interval_hours']);
});

it('creates fixed prescription with 48h interval (alternating days) and calculates frequency_times', function () {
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

it('interval_hours cannot be sent in SOS prescription (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'interval_hours' => 8,
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['interval_hours']);
});

it('first_dose_time cannot be sent in SOS prescription (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_type' => PrescriptionFrequencyType::Sos->value,
            'first_dose_time' => '08:00',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['first_dose_time']);
});

it('first_dose_time must have valid HH:MM format', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'first_dose_time' => '25:00',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['first_dose_time']);
});

it('client-sent frequency_times rejected (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'frequency_times' => ['08:00', '20:00'],
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['frequency_times']);
});

it('invalid route rejected (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'route' => 'invalida',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['route']);
});

it('invalid status rejected (422)', function () {
    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id, [
            'status' => 'inexistente',
        ]));

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['status']);
});

it('admin of facility A updates facility A prescription', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'status' => PrescriptionStatus::Active->value,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", [
            'dosage' => '100mg',
            'status' => PrescriptionStatus::Suspended->value,
        ]);

    $response->assertStatus(200)
        ->assertJsonFragment(['dosage' => '100mg', 'status' => PrescriptionStatus::Suspended->value]);
});

it('show returns first_dose_time in H:i format even when stored with seconds', function () {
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

it('update normalizes first_dose_time with seconds to H:i', function () {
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

it('store normalizes first_dose_time with seconds to H:i', function () {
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

it('nurse of facility A updates facility A prescription', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->nurseA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => '75mg']);

    $response->assertStatus(200)->assertJsonFragment(['dosage' => '75mg']);
});

it('update recalculates frequency_times when interval changes', function () {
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

it('update converts fixed to SOS and zeros derived fields', function () {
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

it('caregiver CANNOT update prescription (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => 'Hackeado']);

    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('validates a prescription update before checking the write role', function () {
    $prescription = Prescription::factory()->create(['resident_id' => $this->residentA->id]);

    $this->actingAs($this->caregiverA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['status' => 'invalid'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');
});

it('validates a bound prescription update before checking resident ownership', function () {
    $prescription = Prescription::factory()->create(['resident_id' => $this->residentB->id]);

    $this->actingAs($this->adminA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['status' => 'invalid'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('status');
});

it('returns the binding error for a missing prescription before validating the update', function () {
    $missingId = Prescription::withTrashed()->max('id') + 1;

    $this->actingAs($this->adminA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$missingId}", ['status' => 'invalid'])
        ->assertNotFound()
        ->assertJsonPath('message', 'Resource not found.');
});

it('checks the write role before prescription ownership', function () {
    $prescription = Prescription::factory()->create(['resident_id' => $this->residentB->id]);

    $this->actingAs($this->caregiverA)
        ->patchJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => '10mg'])
        ->assertForbidden()
        ->assertJsonPath('message', 'This action is unauthorized.');
});

it('family member CANNOT update prescription (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->putJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}", ['dosage' => 'Hackeado']);

    $response->assertStatus(403);
});

it('admin of facility A does NOT update facility B resident prescription (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->putJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}", ['dosage' => 'Hacked']);

    $response->assertStatus(403);
});

it('update validates facility when changing medication_id', function () {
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

it('supports PATCH in addition to PUT', function () {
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

it('admin of facility A soft deletes facility A prescription', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}")
        ->assertStatus(200);

    $this->assertSoftDeleted('prescriptions', ['id' => $prescription->id]);
});

it('caregiver CANNOT soft delete (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('family member CANNOT soft delete (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
    ]);

    $response = $this->actingAs($this->familiar)
        ->deleteJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin of facility A does NOT delete facility B resident prescription (403)', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $this->medicationB->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->deleteJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}");

    $response->assertStatus(403);
});

it('admin of facility A administers active SOS prescription', function () {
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

it('nurse administers PRN', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn")
        ->assertStatus(201);
});

it('caregiver administers PRN', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $this->actingAs($this->caregiverA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn")
        ->assertStatus(201);
});

it('family member NOT administer PRN (403)', function () {
    $prescription = ($this->activeSos)($this->residentA->id, $this->medicationA->id);

    $response = $this->actingAs($this->familiar)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(403);
});

it('admin of facility A does NOT administer PRN of facility B resident (403)', function () {
    $prescription = ($this->activeSos)($this->residentB->id, $this->medicationB->id);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentB->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(403);
});

it('returns 404 when prescription does not belong to resident of URL', function () {
    $prescription = ($this->activeSos)($this->residentB->id, $this->medicationB->id);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(404);
});

it('NOT administer PRN in fixed prescription (422)', function () {
    $prescription = Prescription::factory()->fixed()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'status' => PrescriptionStatus::Active->value,
    ]);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(422);
});

it('NOT administer PRN in suspended SOS prescription (422)', function () {
    $prescription = Prescription::factory()->sos()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'status' => PrescriptionStatus::Suspended->value,
    ]);

    $response = $this->actingAs($this->adminA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}/administer-prn");

    $response->assertStatus(422);
});

it('dispatches RecordAccessed on list', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/prescriptions");

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === Prescription::class
            && $event->action === 'view'
            && $event->residentId == $this->residentA->id;
    });
});

it('dispatches RecordModified create', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($this->medicationA->id));

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) {
        return $event->action === 'create'
            && $event->modelClass === Prescription::class;
    });
});

it('dispatches RecordModified update', function () {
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

it('dispatches RecordModified delete', function () {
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

it('dispatches RecordModified create of MedicationSchedule on PRN administration', function () {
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

it('creates only future doses when creating a fixed prescription', function () {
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

it('does NOT create doses when creating SOS prescription', function () {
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

it('update reconciles future pending doses and preserves history', function () {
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

it('update keeps pending dose IDs whose time did not change', function () {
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

it('suspending prescription removes future pending doses today', function () {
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

it('deleting prescription removes future pending doses today', function () {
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

it('rejects prescription with discontinued medication (422)', function () {
    $medication = Medication::factory()->discontinued()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($medication->id))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);

    expect(Prescription::count())->toBe(0);
});

it('rejects prescription with deleted medication (422)', function () {
    $medication = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $medication->delete();

    $this->actingAs($this->nurseA)
        ->postJson("/api/residents/{$this->residentA->id}/prescriptions", ($this->validFixedPayload)($medication->id))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['medication_id']);
});

it('update rejects switching to a discontinued medication (422)', function () {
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

it('update accepts re-sending current medication even after discontinued', function () {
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

it('never reopens a closed prescription, with or without an exit', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->residentA->id, 'medication_id' => $this->medicationA->id, 'status' => 'closed',
    ]);
    $url = "/api/residents/{$this->residentA->id}/prescriptions/{$prescription->id}";

    $this->actingAs($this->nurseA)->putJson($url, ['status' => 'active'])
        ->assertConflict()->assertJsonPath('code', 'PRESCRIPTION_CLOSED');
    // Sending closed again or editing other fields keeps working.
    $this->actingAs($this->nurseA)->putJson($url, ['status' => 'closed', 'instructions' => 'History note'])->assertOk();

    expect($prescription->fresh()->status->value)->toBe('closed')
        ->and(MedicationSchedule::where('prescription_id', $prescription->id)->count())->toBe(0);
});
