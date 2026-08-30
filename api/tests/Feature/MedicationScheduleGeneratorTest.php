<?php

use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Enums\PrescriptionStatus;
use App\Services\MedicationScheduleGenerator;
use Carbon\Carbon;

beforeEach(function () {
    $this->facility = Facility::factory()->create();

    $this->user = User::factory()->create(['facility_id' => $this->facility->id]);
    $this->medication = Medication::factory()->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);

    $this->generator = app(MedicationScheduleGenerator::class);
});

it('generates schedule records for each time of an active prescription', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00', '20:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->addDays(5)->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    expect($count)->toBe(2);

    expect(MedicationSchedule::where('prescription_id', $prescription->id)->count())->toBe(2);
    expect(MedicationSchedule::where('prescription_id', $prescription->id)
        ->where('scheduled_at', $date->copy()->setTime(8, 0))
        ->exists())->toBeTrue();
    expect(MedicationSchedule::where('prescription_id', $prescription->id)
        ->where('scheduled_at', $date->copy()->setTime(20, 0))
        ->exists())->toBeTrue();
});

it('does not duplicate records when generation runs twice on the same date', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['06:00', '12:00', '18:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();

    $firstRun = $this->generator->generateForDate($date);
    $secondRun = $this->generator->generateForDate($date);

    expect($firstRun)->toBe(3);
    expect($secondRun)->toBe(0);
    expect(MedicationSchedule::whereDate('scheduled_at', $date->toDateString())->count())->toBe(3);
});

it('does not generate records for an expired prescription', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00', '20:00'],
        'start_date' => now()->subDays(30)->toDateString(),
        'end_date' => now()->subDays(5)->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    expect($count)->toBe(0);
    expect(MedicationSchedule::count())->toBe(0);
});

it('does not generate records for a prescription whose start date is in the future', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->addDays(5)->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $count = $this->generator->generateForDate(Carbon::today());

    expect($count)->toBe(0);
    expect(MedicationSchedule::count())->toBe(0);
});

it('does not generate records for a non-active prescription', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'status' => 'suspended',
    ]);

    $count = $this->generator->generateForDate(Carbon::today());

    expect($count)->toBe(0);
    expect(MedicationSchedule::count())->toBe(0);
});

it('closes expired prescriptions with end_date yesterday when generateForDate runs', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->subDay()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    $prescription = Prescription::where('medication_id', $this->medication->id)->first();

    expect($prescription->status->value)->toBe(PrescriptionStatus::Closed->value);
});

it('does not close prescription with end_date today', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    $prescription = Prescription::where('medication_id', $this->medication->id)->first();

    expect($prescription->status->value)->toBe(PrescriptionStatus::Active->value);
    expect($count)->toBeGreaterThan(0);
});

it('does not close prescription with end_date tomorrow', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->addDay()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    $prescription = Prescription::where('medication_id', $this->medication->id)->first();

    expect($prescription->status->value)->toBe(PrescriptionStatus::Active->value);
    expect($count)->toBeGreaterThan(0);
});

it('does not close prescription with end_date null', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => null,
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    $prescription = Prescription::where('medication_id', $this->medication->id)->first();

    expect($prescription->status->value)->toBe(PrescriptionStatus::Active->value);
    expect($count)->toBeGreaterThan(0);
});

it('does not close suspended prescription even if expired', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->subDay()->toDateString(),
        'status' => 'suspended',
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    $prescription = Prescription::where('medication_id', $this->medication->id)->first();

    expect($prescription->status->value)->toBe('suspended');
    expect($count)->toBe(0);
});

it('running the command twice on the same day is idempotent', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00', '20:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->addDay()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();

    $firstRun = $this->generator->generateForDate($date);
    $secondRun = $this->generator->generateForDate($date);

    expect($firstRun)->toBeGreaterThan(0);
    expect($secondRun)->toBe(0);
    expect(MedicationSchedule::whereDate('scheduled_at', $date->toDateString())->count())->toBe($firstRun);
});

it('closes expired prescriptions before generating schedule while keeping active ones open', function () {
    $expiredPrescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->subDay()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $activePrescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->toDateString(),
        'status' => PrescriptionStatus::Active->value,
    ]);

    $date = Carbon::today();

    $count = $this->generator->generateForDate($date);

    $closedPrescription = Prescription::where('medication_id', $this->medication->id)->first();

    expect($closedPrescription->status->value)->toBe(PrescriptionStatus::Closed->value);
    expect($activePrescription->status->value)->toBe(PrescriptionStatus::Active->value);
    expect($count)->toBeGreaterThan(0);
});