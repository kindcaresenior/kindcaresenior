<?php

use App\Enums\IngestionStatus;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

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

it('calcula os KPIs e a média de aceitação diária com exatidão', function () {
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

it('dispara o alerta de baixa ingestão com 2+ recusas ou ingestão mínima em 24h', function () {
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

it('dispara o alerta de desidratação quando a ingestão fica abaixo de 60% da meta após as 15:00', function () {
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

it('não avalia o risco de desidratação antes das 15:00', function () {
    Carbon::setTestNow('2026-10-07 14:59:00');

    ($this->prescription)($this->residentA, ['hydration_target_ml' => 2000]);

    ($this->dashboard)($this->caregiverA)
        ->assertStatus(200)
        ->assertJsonCount(0, 'data.alerts.hydration_risk');
});

it('lista as intercorrências de hoje em ordem decrescente', function () {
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

it('isola os indicadores e alertas por facility', function () {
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

it('permite admin, nutricionista, enfermeiro e cuidador e nega familiar e cozinha', function () {
    foreach ([$this->adminA, $this->nutritionistA, $this->nurseA, $this->caregiverA] as $user) {
        ($this->dashboard)($user)->assertStatus(200);
    }

    foreach ([$this->familiarA, $this->kitchenA] as $user) {
        ($this->dashboard)($user)->assertStatus(403);
    }
});

it('exige autenticação', function () {
    $this->getJson('/api/nutrition/dashboard')->assertStatus(401);
});
