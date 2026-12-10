<?php

use App\Enums\PrescriptionStatus;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\FacilityService;
use App\Services\MedicationScheduleGenerator;
use Carbon\Carbon;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    // These tests assume UTC wall-clock times; time zone behavior has its own tests.
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);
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
        'status' => 'active',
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
        'status' => 'active',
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
        'status' => 'active',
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
        'status' => 'active',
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

it('does not generate records for SOS prescriptions', function () {
    Prescription::factory()->sos()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'start_date' => now()->subDays(5)->toDateString(),
        'status' => 'active',
    ]);

    $count = $this->generator->generateForDate(Carbon::today());

    expect($count)->toBe(0);
    expect(MedicationSchedule::count())->toBe(0);
});

it('generates alternate-day schedules only on even parity days from the start date', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'interval_hours' => 48,
        'first_dose_time' => '08:00',
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(6)->toDateString(),
        'status' => 'active',
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date);

    // 6 days since start is an even parity → today is a dose day.
    expect($count)->toBe(1);
    expect(MedicationSchedule::whereDate('scheduled_at', $date->toDateString())->count())->toBe(1);
});

it('skips alternate-day prescriptions on odd parity days', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'interval_hours' => 48,
        'first_dose_time' => '08:00',
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(7)->toDateString(),
        'status' => 'active',
    ]);

    $count = $this->generator->generateForDate(Carbon::today());

    // 7 days since start is an odd parity → today is NOT a dose day.
    expect($count)->toBe(0);
    expect(MedicationSchedule::count())->toBe(0);
});

it('does not duplicate alternate-day schedules when generation runs twice', function () {
    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'interval_hours' => 48,
        'first_dose_time' => '08:00',
        'frequency_times' => ['08:00'],
        'start_date' => now()->toDateString(),
        'status' => 'active',
    ]);

    $date = Carbon::today();
    $firstRun = $this->generator->generateForDate($date);
    $secondRun = $this->generator->generateForDate($date);

    expect($firstRun)->toBe(1);
    expect($secondRun)->toBe(0);
    expect(MedicationSchedule::whereDate('scheduled_at', $date->toDateString())->count())->toBe(1);
});

it('does not generate records for a discontinued medication', function () {
    $discontinued = Medication::factory()->discontinued()->create(['facility_id' => $this->facility->id]);

    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $discontinued->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ]);

    expect($this->generator->generateForDate(Carbon::today()))->toBe(0);
    expect(MedicationSchedule::count())->toBe(0);
});

it('does not generate records for a soft-deleted medication', function () {
    $medication = Medication::factory()->create(['facility_id' => $this->facility->id]);

    Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => null,
        'status' => 'active',
    ]);
    $medication->delete();

    expect($this->generator->generateForDate(Carbon::today()))->toBe(0);
});

it('does not generate new doses for a closed facility and keeps its history', function () {
    $this->user->update(['status' => 'inactive']);
    $this->resident->update(['status' => 'discharged']);
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['08:00', '14:00', '20:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'status' => 'active',
    ]);
    $this->generator->generateForDate(Carbon::today());
    app(FacilityService::class)->close($this->facility);

    // No new dose; the prescription and the doses already created stay.
    expect($this->generator->generateForDate(Carbon::tomorrow()))->toBe(0);
    expect(MedicationSchedule::where('prescription_id', $prescription->id)->count())->toBe(3)
        ->and($prescription->refresh()->status)->toBe(PrescriptionStatus::Active);
});

it('skips slots earlier than notBefore, so a mid-day restart creates no retroactive doses', function () {
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['06:00', '12:00', '18:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'status' => 'active',
    ]);

    $date = Carbon::today();
    $count = $this->generator->generateForDate($date, $date->copy()->setTime(10, 0));

    expect($count)->toBe(2);
    expect(MedicationSchedule::where('prescription_id', $prescription->id)->orderBy('scheduled_at')->get()
        ->map(fn ($s) => $s->scheduled_at->format('H:i'))->all())->toBe(['12:00', '18:00']);
});

it('the command with --upcoming-only skips slots that already passed', function () {
    $this->travelTo(Carbon::today()->setTime(10, 0));
    $prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_times' => ['06:00', '12:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'status' => 'active',
    ]);

    $this->artisan('medications:generate-schedule', ['--upcoming-only' => true])->assertSuccessful();

    expect(MedicationSchedule::where('prescription_id', $prescription->id)->count())->toBe(1);

    $this->artisan('medications:generate-schedule')->assertSuccessful();

    expect(MedicationSchedule::where('prescription_id', $prescription->id)->count())->toBe(2);
});

// Auto-close of expired prescriptions (TASK-203 addendum).

function autoClosePrescription(object $test, ?string $endDate, string $status = 'active'): Prescription
{
    return Prescription::factory()->create([
        'resident_id' => $test->resident->id,
        'medication_id' => $test->medication->id,
        'frequency_times' => ['08:00'],
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => $endDate,
        'status' => $status,
    ]);
}

it('closes an active prescription whose end date was yesterday and audits it as a system action', function () {
    $expired = autoClosePrescription($this, now()->subDay()->toDateString());
    Event::fake([RecordModified::class]);

    $count = $this->generator->generateForDate(Carbon::today());

    expect($expired->refresh()->status)->toBe(PrescriptionStatus::Closed);
    expect($count)->toBe(0);
    Event::assertDispatched(RecordModified::class, fn (RecordModified $event) => $event->modelClass === Prescription::class
        && $event->modelId === (string) $expired->id
        && $event->residentId === (string) $this->resident->id
        && $event->userId === null
        && $event->action === 'update');
});

it('keeps prescriptions ending today, tomorrow or without an end date active', function () {
    $today = autoClosePrescription($this, now()->toDateString());
    $tomorrow = autoClosePrescription($this, now()->addDay()->toDateString());
    $openEnded = autoClosePrescription($this, null);
    Event::fake([RecordModified::class]);

    $count = $this->generator->generateForDate(Carbon::today());

    expect($today->refresh()->status)->toBe(PrescriptionStatus::Active);
    expect($tomorrow->refresh()->status)->toBe(PrescriptionStatus::Active);
    expect($openEnded->refresh()->status)->toBe(PrescriptionStatus::Active);
    expect($count)->toBe(3);
    Event::assertNotDispatched(RecordModified::class, fn (RecordModified $event) => $event->modelClass === Prescription::class);
});

it('does not close a suspended prescription even if it is expired', function () {
    $suspended = autoClosePrescription($this, now()->subDay()->toDateString(), 'suspended');

    $count = $this->generator->generateForDate(Carbon::today());

    expect($suspended->refresh()->status)->toBe(PrescriptionStatus::Suspended);
    expect($count)->toBe(0);
});

it('closes expired prescriptions and still generates doses for the active ones', function () {
    $expired = autoClosePrescription($this, now()->subDay()->toDateString());
    $active = autoClosePrescription($this, now()->toDateString());

    $count = $this->generator->generateForDate(Carbon::today());

    expect($expired->refresh()->status)->toBe(PrescriptionStatus::Closed);
    expect($active->refresh()->status)->toBe(PrescriptionStatus::Active);
    expect($count)->toBe(1);
    expect(MedicationSchedule::where('prescription_id', $active->id)->count())->toBe(1);
    expect(MedicationSchedule::where('prescription_id', $expired->id)->count())->toBe(0);
});

it('closes each expired prescription only once when generation runs twice', function () {
    autoClosePrescription($this, now()->subDay()->toDateString());
    Event::fake([RecordModified::class]);

    expect($this->generator->closeExpired(Carbon::today()))->toBe(1);
    expect($this->generator->closeExpired(Carbon::today()))->toBe(0);
    Event::assertDispatchedTimes(RecordModified::class, 1);
});

it('uses the system time zone day to decide what is expired', function () {
    SystemSetting::where('key', 'default_timezone')->firstOrFail()->update(['value' => 'America/Sao_Paulo']);
    $this->travelTo(Carbon::parse('2026-11-25 01:00:00', 'UTC')); // 22:00 on the 24th in Sao Paulo
    $endsOn24th = autoClosePrescription($this, '2026-11-24');

    $this->generator->closeExpired($this->generator->dayOf(now()));

    expect($endsOn24th->refresh()->status)->toBe(PrescriptionStatus::Active);
});
