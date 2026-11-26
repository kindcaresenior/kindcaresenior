<?php

use App\Enums\AnthropometricStatus;
use App\Enums\IngestionStatus;
use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use App\Models\VitalSign;
use Carbon\CarbonImmutable;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-25T01:15:00Z'));
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    $this->facility = Facility::factory()->create();
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
    $this->endpoint = '/api/reports/resident-evolution/charts';
    $this->getCharts = fn (array $params = []) => $this->getJson($this->endpoint.'?'.http_build_query($params + ['resident_id' => $this->resident->id]));
});

it('returns vital sign and weight series in ascending order, filtered to the period and valid records', function () {
    VitalSign::factory()->for($this->resident)->create([
        'measured_at' => '2026-11-24 12:00:00',
        'systolic_pressure' => 120,
        'diastolic_pressure' => 80,
        'heart_rate' => 74,
        'blood_glucose' => 110,
    ]);
    VitalSign::factory()->for($this->resident)->create([
        'measured_at' => '2026-11-23 12:00:00',
        'systolic_pressure' => 118,
        'diastolic_pressure' => 78,
        'heart_rate' => 70,
    ]);
    VitalSign::factory()->for($this->resident)->create([
        'measured_at' => '2026-11-24 15:00:00',
        'systolic_pressure' => null,
        'diastolic_pressure' => null,
        'heart_rate' => null,
        'blood_glucose' => 200,
    ]);
    VitalSign::factory()->for($this->resident)->create([
        'measured_at' => '2026-11-24 18:00:00',
        'systolic_pressure' => 130,
        'diastolic_pressure' => 85,
        'heart_rate' => 80,
    ])->delete();
    VitalSign::factory()->for($this->resident)->create([
        'measured_at' => '2026-11-25 03:00:00',
        'systolic_pressure' => 140,
        'diastolic_pressure' => 90,
        'heart_rate' => 90,
    ]);

    $valid = $this->resident->anthropometricMeasurements()->create([
        'measured_at' => '2026-11-24 12:00:00',
        'weight_kg' => 58.7,
        'height_cm' => 160,
        'bmi' => 22.9,
        'is_estimated' => false,
        'recorded_by' => $this->user->id,
    ]);
    $this->resident->anthropometricMeasurements()->create([
        'measured_at' => '2026-11-23 12:00:00',
        'weight_kg' => 59.0,
        'height_cm' => 160,
        'bmi' => 23.0,
        'is_estimated' => true,
        'recorded_by' => $this->user->id,
    ]);
    $enteredInError = $this->resident->anthropometricMeasurements()->create([
        'measured_at' => '2026-11-24 18:00:00',
        'weight_kg' => 99.0,
        'height_cm' => 160,
        'bmi' => 38.7,
        'is_estimated' => false,
        'recorded_by' => $this->user->id,
    ]);
    $enteredInError->forceFill([
        'status' => AnthropometricStatus::EnteredInError,
        'invalidated_by' => $this->user->id,
        'invalidated_at' => now(),
        'invalidation_reason' => 'Wrong scale',
    ])->save();

    $this->actingAs($this->user);
    ($this->getCharts)(['from' => '2026-11-23', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.vital_signs', [
            ['measured_at' => '2026-11-23T12:00:00.000000Z', 'systolic' => 118, 'diastolic' => 78, 'heart_rate' => 70],
            ['measured_at' => '2026-11-24T12:00:00.000000Z', 'systolic' => 120, 'diastolic' => 80, 'heart_rate' => 74],
        ])
        ->assertJsonPath('data.weight', [
            ['measured_at' => '2026-11-23T12:00:00.000000Z', 'weight_kg' => 59, 'is_estimated' => true],
            ['measured_at' => '2026-11-24T12:00:00.000000Z', 'weight_kg' => 58.7, 'is_estimated' => false],
        ]);
});

it('returns hydration by local day, distinguishes missing logs from low volume, and uses the prescription in force at period end', function () {
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'hydration_target_ml' => 1500,
        'valid_from' => '2026-11-01 00:00:00',
        'valid_until' => null,
        'is_active' => false,
    ]);
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'hydration_target_ml' => 2000,
        // 2026-11-25 02:00 in America/Sao_Paulo: after the period ends.
        'valid_from' => '2026-11-25 05:00:00',
        'valid_until' => null,
        'is_active' => true,
    ]);

    HydrationLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->user->id,
        'amount_ml' => 1000,
        'recorded_at' => '2026-11-24 05:00:00',
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->user->id,
        'amount_ml' => 620,
        'recorded_at' => '2026-11-24 12:00:00',
    ]);
    HydrationLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->user->id,
        'amount_ml' => 300,
        'recorded_at' => '2026-11-23 12:00:00',
    ]);

    $this->actingAs($this->user);
    ($this->getCharts)(['from' => '2026-11-22', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.hydration.target_ml', 1500)
        ->assertJsonPath('data.hydration.days_met', 1)
        ->assertJsonPath('data.hydration.days', [
            ['date' => '2026-11-22', 'total_ml' => null, 'logs' => 0],
            ['date' => '2026-11-23', 'total_ml' => 300, 'logs' => 1],
            ['date' => '2026-11-24', 'total_ml' => 1620, 'logs' => 2],
        ]);
});

it('uses a prescription that starts in the evening of the last local day as the hydration target', function () {
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'hydration_target_ml' => 1500,
        'valid_from' => '2026-11-01 00:00:00',
        'valid_until' => null,
        'is_active' => false,
    ]);
    // 2026-11-24 22:00 in America/Sao_Paulo, still inside the last day of the period.
    NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'hydration_target_ml' => 2000,
        'valid_from' => '2026-11-25 01:00:00',
        'valid_until' => null,
        'is_active' => true,
    ]);

    $this->actingAs($this->user);
    ($this->getCharts)(['from' => '2026-11-24', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.hydration.target_ml', 2000);
});

it('sums hydration by local day and returns null target and days_met when no prescription is in force', function () {
    HydrationLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->user->id,
        'amount_ml' => 400,
        'recorded_at' => '2026-11-25 01:00:00',
    ]);

    $this->actingAs($this->user);
    ($this->getCharts)(['from' => '2026-11-24', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.hydration.target_ml', null)
        ->assertJsonPath('data.hydration.days_met', null)
        ->assertJsonPath('data.hydration.days', [
            ['date' => '2026-11-24', 'total_ml' => 400, 'logs' => 1],
        ]);
});

it('returns meal acceptance by day, refusal counts and refusal meal types', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
    ]);
    $lunch = PrescribedMeal::factory()->for($prescription)->create(['meal_type' => 'lunch']);
    $dinner = PrescribedMeal::factory()->for($prescription)->create(['meal_type' => 'dinner']);
    $breakfast = PrescribedMeal::factory()->for($prescription)->create(['meal_type' => 'breakfast']);

    foreach ([
        ['2026-11-24 12:00:00', IngestionStatus::FULL_100, $lunch->id],
        ['2026-11-24 15:00:00', IngestionStatus::HALF_50, $dinner->id],
        ['2026-11-24 18:00:00', IngestionStatus::REFUSED, $breakfast->id],
        ['2026-11-23 12:00:00', IngestionStatus::REFUSED, $dinner->id],
    ] as [$date, $status, $mealId]) {
        MealIngestionLog::factory()->create([
            'facility_id' => $this->facility->id,
            'resident_id' => $this->resident->id,
            'prescribed_meal_id' => $mealId,
            'logged_by_user_id' => $this->user->id,
            'ingestion_status' => $status,
            'recorded_at' => $date,
        ]);
    }

    $this->actingAs($this->user);
    ($this->getCharts)(['from' => '2026-11-22', 'to' => '2026-11-24'])
        ->assertOk()
        ->assertJsonPath('data.meals.refusals', 2)
        ->assertJsonPath('data.meals.refusal_meal_types', ['breakfast', 'dinner'])
        ->assertJsonPath('data.meals.days', [
            ['date' => '2026-11-22', 'acceptance_percent' => null, 'logs' => 0, 'refusals' => 0],
            ['date' => '2026-11-23', 'acceptance_percent' => 0, 'logs' => 1, 'refusals' => 1],
            ['date' => '2026-11-24', 'acceptance_percent' => 50, 'logs' => 3, 'refusals' => 1],
        ]);
});

it('audits chart reads and enforces facility isolation', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->user);
    ($this->getCharts)()->assertOk();
    Event::assertDispatched(RecordAccessed::class, fn ($event) => $event->modelClass === 'report.resident-evolution'
        && $event->modelId === null
        && $event->residentId === (string) $this->resident->id
        && $event->userId === (string) $this->user->id
        && $event->action === 'view');

    $foreign = Resident::factory()->for(Facility::factory())->create();
    $this->getJson($this->endpoint.'?resident_id='.$foreign->id)->assertUnprocessable();

    $otherFacilityUser = User::factory()->withRole('nurse')->create(['facility_id' => Facility::factory()->create()->id]);
    $this->actingAs($otherFacilityUser);
    $this->getJson($this->endpoint.'?resident_id='.$this->resident->id)->assertUnprocessable();
});
