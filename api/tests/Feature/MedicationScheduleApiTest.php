<?php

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

    $this->medicationA = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->prescriptionA = Prescription::factory()->create([
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'frequency_times' => ['08:00', '20:00'],
        'start_date' => now()->subDays(10)->toDateString(),
        'status' => 'active',
    ]);
});

it('admin lists today schedules', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString());

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id'))->toContain($schedule->id);
});

it('nurse lists schedules', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->nurseA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString());

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id'))->toContain($schedule->id);
});

it('caregiver lists schedules', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString());

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id'))->toContain($schedule->id);
});

it('familiar cannot list (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson('/api/medication-schedules');

    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('facility isolation on index', function () {
    $scheduleA = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $medicationB = Medication::factory()->create(['facility_id' => $this->facilityB->id]);
    $prescriptionB = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $medicationB->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(10)->toDateString(),
        'status' => 'active',
    ]);
    $scheduleB = MedicationSchedule::factory()->create([
        'prescription_id' => $prescriptionB->id,
        'resident_id' => $this->residentB->id,
        'medication_id' => $medicationB->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString());

    $response->assertStatus(200);
    $ids = collect($response->json('data'))->pluck('id');
    expect($ids->contains($scheduleA->id))->toBeTrue();
    expect($ids->contains($scheduleB->id))->toBeFalse();
});

it('PATCH administered fills administered_at and administered_by', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->subHour()->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->caregiverA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", [
            'status' => 'administered',
            'administered_at' => '2030-01-01T00:00:00Z',
            'administered_by' => 999,
        ]);

    $response->assertStatus(200);
    $schedule->refresh();
    expect($schedule->status->value)->toBe('administered');
    expect($schedule->administered_by)->toBe($this->caregiverA->id);
    expect($schedule->administered_at)->not->toBeNull();
});

it('PATCH cancelled requires notes', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->nurseA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", ['status' => 'cancelled']);

    $response->assertStatus(422)->assertJsonValidationErrors(['notes']);
});

it('PATCH cancelled with notes succeeds', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->nurseA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", [
            'status' => 'cancelled',
            'notes' => 'resident refused',
        ]);

    $response->assertStatus(200);
    $schedule->refresh();
    expect($schedule->status->value)->toBe('cancelled');
    expect($schedule->notes)->toBe('resident refused');
});

it('PATCH administered -> pending rejected (422)', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'administered',
        'administered_at' => now(),
        'administered_by' => $this->adminA->id,
    ]);

    $response = $this->actingAs($this->adminA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", ['status' => 'pending']);

    $response->assertStatus(422);
});

it('PATCH cancelled -> pending rejected (422)', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'cancelled',
    ]);

    $response = $this->actingAs($this->adminA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", ['status' => 'pending']);

    $response->assertStatus(422);
});

it('familiar cannot PATCH (403)', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->subHour()->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->familiar)
        ->patchJson("/api/medication-schedules/{$schedule->id}", ['status' => 'administered']);

    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('PATCH on schedule from another facility returns 403', function () {
    $medicationB = Medication::factory()->create(['facility_id' => $this->facilityB->id]);
    $prescriptionB = Prescription::factory()->create([
        'resident_id' => $this->residentB->id,
        'medication_id' => $medicationB->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(10)->toDateString(),
        'status' => 'active',
    ]);
    $scheduleFromB = MedicationSchedule::factory()->create([
        'prescription_id' => $prescriptionB->id,
        'resident_id' => $this->residentB->id,
        'medication_id' => $medicationB->id,
        'scheduled_at' => now()->subHour()->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->adminA)
        ->patchJson("/api/medication-schedules/{$scheduleFromB->id}", ['status' => 'administered']);

    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('dispatches RecordAccessed on index', function () {
    MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString());

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === MedicationSchedule::class
            && $event->action === 'view';
    });
});

it('dispatches RecordModified on update', function () {
    $schedule = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->subHour()->toDateTimeString(),
        'status' => 'pending',
    ]);

    Event::fake();

    $this->actingAs($this->nurseA)
        ->patchJson("/api/medication-schedules/{$schedule->id}", [
            'status' => 'administered',
        ]);

    Event::assertDispatched(RecordModified::class, function (RecordModified $event) use ($schedule) {
        return $event->modelClass === MedicationSchedule::class
            && (string) $event->modelId === (string) $schedule->id
            && $event->action === 'update';
    });
});

it('status filter works', function () {
    MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);
    MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(10, 0)->toDateTimeString(),
        'status' => 'administered',
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString().'&status=pending');

    $response->assertStatus(200);
    $statuses = collect($response->json('data'))->pluck('status');
    expect($statuses->every(fn ($s) => $s === 'pending'))->toBeTrue();
});

it('resident_id filter works', function () {
    $otherResident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $medForOther = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
    $prescriptionOther = Prescription::factory()->create([
        'resident_id' => $otherResident->id,
        'medication_id' => $medForOther->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(10)->toDateString(),
        'status' => 'active',
    ]);

    MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescriptionA->id,
        'resident_id' => $this->residentA->id,
        'medication_id' => $this->medicationA->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);
    MedicationSchedule::factory()->create([
        'prescription_id' => $prescriptionOther->id,
        'resident_id' => $otherResident->id,
        'medication_id' => $medForOther->id,
        'scheduled_at' => now()->setTime(8, 0)->toDateTimeString(),
        'status' => 'pending',
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/medication-schedules?date='.now()->toDateString().'&resident_id='.$otherResident->id);

    $response->assertStatus(200);
    $residentIds = collect($response->json('data'))->pluck('resident_id');
    expect($residentIds->every(fn ($id) => (string) $id === (string) $otherResident->id))->toBeTrue();
});
