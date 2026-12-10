<?php

use App\Enums\IngestionStatus;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    // The cases below were written in UTC; the time zone cases set their own.
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'UTC']);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->kitchenA = User::factory()->withRole('kitchen')->create(['facility_id' => $this->facilityA->id]);
    $this->familiarA = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistB = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityB->id]);
    $this->nurseB = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityB->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '101']);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id, 'room' => '201']);

    $this->mealLog = function (array $overrides = []): MealIngestionLog {
        return MealIngestionLog::create(array_merge([
            'facility_id' => $this->facilityA->id,
            'resident_id' => $this->residentA->id,
            'logged_by_user_id' => $this->caregiverA->id,
            'ingestion_status' => IngestionStatus::HALF_50->value,
            'recorded_at' => now(),
        ], $overrides));
    };

    $this->hydrationLog = function (array $overrides = []): HydrationLog {
        return HydrationLog::create(array_merge([
            'facility_id' => $this->facilityA->id,
            'resident_id' => $this->residentA->id,
            'logged_by_user_id' => $this->caregiverA->id,
            'amount_ml' => 200,
            'recorded_at' => now(),
        ], $overrides));
    };

    $this->prescription = function (Resident $resident, array $overrides = []): NutritionalPrescription {
        return NutritionalPrescription::factory()->create(array_merge([
            'facility_id' => $resident->facility_id,
            'resident_id' => $resident->id,
            'dietitian_id' => $resident->facility_id === $this->facilityA->id
                ? $this->adminA->id
                : $this->nutritionistB->id,
            'is_active' => true,
            'hydration_target_ml' => 2000,
        ], $overrides));
    };

    $this->dashboard = function (User $user) {
        return $this->actingAs($user)->getJson('/api/nutrition/dashboard');
    };
});

it('calculates KPIs and daily acceptance mean with precision', function () {
    Carbon::setTestNow('2026-10-07 20:00:00');

    foreach ([
        IngestionStatus::FULL_100,
        IngestionStatus::PARTIAL_75,
        IngestionStatus::HALF_50,
        IngestionStatus::REFUSED,
    ] as $status) {
        ($this->mealLog)([
            'ingestion_status' => $status->value,
            'recorded_at' => now()->subHours(2),
        ]);
    }

    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::FULL_100->value,
        'recorded_at' => now()->subDay(),
    ]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonPath('data.kpis.total_active_residents', 1)
        ->assertJsonPath('data.kpis.prescriptions_active_count', 0)
        ->assertJsonPath('data.kpis.meals_served_today', 4)
        ->assertJsonPath('data.kpis.average_acceptance_percentage', 56.25);
});

it('dispatches the low ingestion alert with 2+ refusals or minimum ingestion in 24h', function () {
    Carbon::setTestNow('2026-10-07 12:00:00');

    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::REFUSED->value,
        'recorded_at' => now()->subHours(2),
    ]);
    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::MINIMAL_25->value,
        'recorded_at' => now()->subHours(4),
    ]);

    $residentA2 = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '102']);
    ($this->mealLog)([
        'resident_id' => $residentA2->id,
        'ingestion_status' => IngestionStatus::REFUSED->value,
        'recorded_at' => now()->subHour(),
    ]);

    $residentA3 = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '103']);
    ($this->mealLog)([
        'resident_id' => $residentA3->id,
        'ingestion_status' => IngestionStatus::REFUSED->value,
        'recorded_at' => now()->subHours(25),
    ]);
    ($this->mealLog)([
        'resident_id' => $residentA3->id,
        'ingestion_status' => IngestionStatus::MINIMAL_25->value,
        'recorded_at' => now()->subHours(26),
    ]);

    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::FULL_100->value,
        'recorded_at' => now()->subHours(3),
    ]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonCount(1, 'data.alerts.low_intake')
        ->assertJsonPath('data.alerts.low_intake.0.resident_id', $this->residentA->id)
        ->assertJsonPath('data.alerts.low_intake.0.resident_name', $this->residentA->name)
        ->assertJsonPath('data.alerts.low_intake.0.room', '101')
        ->assertJsonPath('data.alerts.low_intake.0.qualifying_records', 2);
});

it('dispatches the dehydration alert when ingestion is below 60% of the target after 15:00', function () {
    Carbon::setTestNow('2026-10-07 15:30:00');

    ($this->prescription)($this->residentA, ['hydration_target_ml' => 2000]);
    ($this->hydrationLog)(['amount_ml' => 500, 'recorded_at' => now()->subHours(3)]);
    ($this->hydrationLog)(['amount_ml' => 300, 'recorded_at' => now()->subHour()]);

    $residentA2 = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '102']);
    ($this->prescription)($residentA2, ['hydration_target_ml' => 1500]);
    ($this->hydrationLog)([
        'resident_id' => $residentA2->id,
        'amount_ml' => 1000,
        'recorded_at' => now()->subHours(2),
    ]);

    $residentA3 = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'room' => '103']);
    ($this->prescription)($residentA3, ['hydration_target_ml' => 1000]);
    ($this->hydrationLog)([
        'resident_id' => $residentA3->id,
        'amount_ml' => 600,
        'recorded_at' => now()->subHour(),
    ]);

    $residentA4 = Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'status' => 'discharged',
    ]);
    ($this->prescription)($residentA4, ['hydration_target_ml' => 3000]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonPath('data.kpis.total_active_residents', 3)
        ->assertJsonPath('data.kpis.prescriptions_active_count', 4)
        ->assertJsonCount(1, 'data.alerts.hydration_risk')
        ->assertJsonPath('data.alerts.hydration_risk.0.resident_id', $this->residentA->id)
        ->assertJsonPath('data.alerts.hydration_risk.0.hydration_target_ml', 2000)
        ->assertJsonPath('data.alerts.hydration_risk.0.total_ml_today', 800)
        ->assertJsonPath('data.alerts.hydration_risk.0.percentage', 40);
});

it('evaluates dehydration at 22:00 local time when the server clock is already past midnight UTC', function () {
    SystemSetting::query()->where('key', 'default_timezone')->firstOrFail()->update(['value' => 'America/Sao_Paulo']);
    // 2026-10-07 22:00 in America/Sao_Paulo.
    Carbon::setTestNow('2026-10-08 01:00:00');

    ($this->prescription)($this->residentA, ['hydration_target_ml' => 2000]);
    ($this->hydrationLog)(['amount_ml' => 500, 'recorded_at' => '2026-10-07 13:00:00']);
    // 21:30 local, still on 10/07.
    ($this->hydrationLog)(['amount_ml' => 300, 'recorded_at' => '2026-10-08 00:30:00']);
    // 23:00 local on 10/06: the previous local day.
    ($this->hydrationLog)(['amount_ml' => 1000, 'recorded_at' => '2026-10-07 02:00:00']);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonCount(1, 'data.alerts.hydration_risk')
        ->assertJsonPath('data.alerts.hydration_risk.0.total_ml_today', 800)
        ->assertJsonPath('data.alerts.hydration_risk.0.percentage', 40);
});

it('counts meals and incidents by the local day', function () {
    SystemSetting::query()->where('key', 'default_timezone')->firstOrFail()->update(['value' => 'America/Sao_Paulo']);
    // 2026-10-07 22:00 in America/Sao_Paulo.
    Carbon::setTestNow('2026-10-08 01:00:00');

    // 17:00 local on 10/07: today, although on the previous UTC date.
    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::FULL_100->value,
        'has_incident' => true,
        'incident_type' => 'coughing',
        'recorded_at' => '2026-10-07 20:00:00',
    ]);
    // 21:30 local on 10/07: today.
    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::HALF_50->value,
        'recorded_at' => '2026-10-08 00:30:00',
    ]);
    // 23:00 local on 10/06: yesterday.
    ($this->mealLog)([
        'ingestion_status' => IngestionStatus::REFUSED->value,
        'has_incident' => true,
        'incident_type' => 'choking',
        'recorded_at' => '2026-10-07 02:00:00',
    ]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonPath('data.kpis.meals_served_today', 2)
        ->assertJsonPath('data.kpis.average_acceptance_percentage', 75)
        ->assertJsonCount(1, 'data.alerts.incidents')
        ->assertJsonPath('data.alerts.incidents.0.incident_type', 'coughing');
});

it('does not evaluate dehydration risk before 15:00', function () {
    Carbon::setTestNow('2026-10-07 14:59:00');

    ($this->prescription)($this->residentA, ['hydration_target_ml' => 2000]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonCount(0, 'data.alerts.hydration_risk');
});

it('lists today interconcerns in descending order', function () {
    Carbon::setTestNow('2026-10-07 16:00:00');

    ($this->mealLog)([
        'has_incident' => true,
        'incident_type' => 'coughing',
        'notes' => 'Tosse persistente durante o almoço',
        'recorded_at' => today()->setTime(10, 0),
    ]);
    ($this->mealLog)([
        'has_incident' => true,
        'incident_type' => 'choking',
        'notes' => 'Engasgo com líquido',
        'recorded_at' => today()->setTime(12, 30),
    ]);
    ($this->mealLog)([
        'has_incident' => true,
        'incident_type' => 'pain',
        'recorded_at' => today()->subDay()->setTime(10, 0),
    ]);
    ($this->mealLog)([
        'has_incident' => false,
        'recorded_at' => today()->setTime(13, 0),
    ]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonCount(2, 'data.alerts.incidents')
        ->assertJsonPath('data.alerts.incidents.0.incident_type', 'choking')
        ->assertJsonPath('data.alerts.incidents.0.resident_name', $this->residentA->name)
        ->assertJsonPath('data.alerts.incidents.0.room', '101')
        ->assertJsonPath('data.alerts.incidents.0.notes', 'Engasgo com líquido')
        ->assertJsonPath('data.alerts.incidents.1.incident_type', 'coughing')
        ->assertJsonPath('data.alerts.incidents.1.notes', 'Tosse persistente durante o almoço');
});

it('isolates indicators and alerts by facility', function () {
    Carbon::setTestNow('2026-10-07 15:30:00');

    ($this->prescription)($this->residentB, ['hydration_target_ml' => 2000]);

    foreach ([
        IngestionStatus::REFUSED,
        IngestionStatus::REFUSED,
        IngestionStatus::MINIMAL_25,
    ] as $index => $status) {
        MealIngestionLog::create([
            'facility_id' => $this->facilityB->id,
            'resident_id' => $this->residentB->id,
            'logged_by_user_id' => $this->nurseB->id,
            'ingestion_status' => $status->value,
            'recorded_at' => now()->subHours($index + 1),
        ]);
    }

    MealIngestionLog::create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
        'logged_by_user_id' => $this->nurseB->id,
        'ingestion_status' => IngestionStatus::HALF_50->value,
        'has_incident' => true,
        'incident_type' => 'choking',
        'notes' => 'Engasgo registrado na instituição B',
        'recorded_at' => today()->setTime(9, 0),
    ]);

    HydrationLog::create([
        'facility_id' => $this->facilityB->id,
        'resident_id' => $this->residentB->id,
        'logged_by_user_id' => $this->nurseB->id,
        'amount_ml' => 500,
        'recorded_at' => now()->subHours(2),
    ]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonPath('data.kpis.total_active_residents', 1)
        ->assertJsonPath('data.kpis.meals_served_today', 0)
        ->assertJsonPath('data.kpis.average_acceptance_percentage', 0)
        ->assertJsonCount(0, 'data.alerts.low_intake')
        ->assertJsonCount(0, 'data.alerts.hydration_risk')
        ->assertJsonCount(0, 'data.alerts.incidents');

    ($this->dashboard)($this->nurseB)
        ->assertStatus(200)
        ->assertJsonPath('data.kpis.total_active_residents', 1)
        ->assertJsonPath('data.kpis.meals_served_today', 4)
        ->assertJsonCount(1, 'data.alerts.low_intake')
        ->assertJsonPath('data.alerts.low_intake.0.resident_id', $this->residentB->id)
        ->assertJsonCount(1, 'data.alerts.hydration_risk')
        ->assertJsonPath('data.alerts.hydration_risk.0.resident_id', $this->residentB->id)
        ->assertJsonCount(1, 'data.alerts.incidents')
        ->assertJsonPath('data.alerts.incidents.0.incident_type', 'choking');
});

it('allows admin, nurse, nutritionist and caregiver and denies family and kitchen', function () {
    foreach ([$this->adminA, $this->nutritionistA, $this->nurseA, $this->caregiverA] as $user) {
        ($this->dashboard)($user)->assertStatus(200);
    }

    foreach ([$this->familiarA, $this->kitchenA] as $user) {
        ($this->dashboard)($user)->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    }
});

it('requires authentication', function () {
    $this->getJson('/api/nutrition/dashboard')->assertStatus(401);
});
