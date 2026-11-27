<?php

use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Services\MedicationScheduleGenerator;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Console\Scheduling\CallbackEvent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Artisan;

// Dose times are wall-clock times in the system time zone, stored in UTC.
// America/Sao_Paulo is UTC-3 (no DST since 2019).

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);

    $this->facility = Facility::factory()->create();
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->medication = Medication::factory()->create(['facility_id' => $this->facility->id]);

    $this->prescription = Prescription::factory()->create([
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'frequency_type' => 'fixed',
        'interval_hours' => 24,
        'first_dose_time' => '20:02',
        'frequency_times' => ['20:02'],
        'start_date' => '2026-11-01',
        'end_date' => null,
        'status' => 'active',
    ]);

    $this->generator = app(MedicationScheduleGenerator::class);
});

it('stores a wall-clock dose time as the matching UTC instant', function () {
    // 2026-11-22 22:00 in Sao Paulo (2026-11-23 01:00 UTC): the local day is still the 22nd.
    $this->travelTo(Carbon::parse('2026-11-23 01:00:00', 'UTC'));

    $this->generator->generateForDate($this->generator->dayOf(now()));

    $schedule = MedicationSchedule::where('prescription_id', $this->prescription->id)->sole();
    expect($schedule->scheduled_at->toIso8601String())->toBe('2026-11-22T23:02:00+00:00');
    expect($schedule->scheduled_at->copy()->setTimezone('America/Sao_Paulo')->format('Y-m-d H:i'))->toBe('2026-11-22 20:02');
});

it('uses the local calendar day, not the UTC day, for "today"', function () {
    $this->travelTo(Carbon::parse('2026-11-23 01:00:00', 'UTC'));

    expect($this->generator->dayOf(now())->toDateString())->toBe('2026-11-22');

    $this->artisan('medications:generate-schedule')->assertSuccessful();

    expect(MedicationSchedule::where('prescription_id', $this->prescription->id)->count())->toBe(1);
});

it('respects a prescription end date on its last local day', function () {
    $this->prescription->update(['end_date' => '2026-11-22']);
    $this->travelTo(Carbon::parse('2026-11-23 01:00:00', 'UTC'));

    expect($this->generator->generateForDate($this->generator->dayOf(now())))->toBe(1);
});

it('lists the doses of a local day, including the ones late in the evening', function () {
    $evening = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescription->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'scheduled_at' => Carbon::parse('2026-11-23 01:30:00', 'UTC'), // 22:30 on the 22nd, local
        'status' => 'pending',
    ]);
    $nextDay = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescription->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'scheduled_at' => Carbon::parse('2026-11-23 03:00:00', 'UTC'), // 00:00 on the 23rd, local
        'status' => 'pending',
    ]);

    $ids = fn (string $date) => collect($this->actingAs($this->nurse)
        ->getJson("/api/medication-schedules?date={$date}")
        ->assertOk()
        ->json('data'))->pluck('id')->all();

    expect($ids('2026-11-22'))->toBe([$evening->id]);
    expect($ids('2026-11-23'))->toBe([$nextDay->id]);
});

it('syncs only the local day of a prescription and replaces misaligned doses', function () {
    $this->travelTo(Carbon::parse('2026-11-22 12:00:00', 'UTC')); // 09:00 local

    // A dose generated before the time zone fix: 20:02 UTC instead of 20:02 local.
    $stale = MedicationSchedule::factory()->create([
        'prescription_id' => $this->prescription->id,
        'resident_id' => $this->resident->id,
        'medication_id' => $this->medication->id,
        'scheduled_at' => Carbon::parse('2026-11-22 20:02:00', 'UTC'),
        'status' => 'pending',
    ]);

    $result = $this->generator->syncForPrescription($this->prescription->fresh(), null, $this->nurse->id);

    expect($result['removed'])->toBe(1)->and($result['created'])->toBe(1);
    expect(MedicationSchedule::find($stale->id))->toBeNull();
    expect(MedicationSchedule::where('prescription_id', $this->prescription->id)->sole()->scheduled_at->toIso8601String())
        ->toBe('2026-11-22T23:02:00+00:00');
});

it('falls back to UTC when the stored time zone is invalid', function () {
    SystemSetting::where('key', 'default_timezone')->update(['value' => json_encode('Not/AZone')]);

    expect(app(SystemSettingsService::class)->timezone())->toBe('UTC');
});

it('schedules the daily generation at midnight of the system time zone', function () {
    $event = collect(app(Schedule::class)->events())
        ->first(fn ($e) => $e->description === 'medications:generate-schedule');

    expect($event->expression)->toBe('0 0 * * *')
        ->and($event->timezone)->toBe('America/Sao_Paulo');
});

it('runs every scheduled task inside the schedule:run process (no proc_open)', function () {
    // Shared hosting disables proc_open: a `$schedule->command()` event would
    // start a child process and fail there.
    $events = collect(app(Schedule::class)->events());

    expect($events)->not->toBeEmpty();
    $events->each(fn ($event) => expect($event)->toBeInstanceOf(CallbackEvent::class));
});

it('generates the day doses when the daily entry runs', function () {
    $event = collect(app(Schedule::class)->events())
        ->first(fn ($e) => $e->description === 'medications:generate-schedule');

    Artisan::spy();
    $event->run(app());

    Artisan::shouldHaveReceived('call')->with('medications:generate-schedule')->once();
});
