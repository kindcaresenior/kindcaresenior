<?php

use App\Enums\DietType;
use App\Enums\MealType;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
});

/*
 |--------------------------------------------------------------------------
 | RDC 502/2021 & RDC 216/2004 — cronograma mínimo de 6 refeições/dia
 |--------------------------------------------------------------------------
 | O conjunto canónico de tipos de refeição, definido no enum MealType,
 | corresponde ao mínimo diário exigido para ILPIs. Qualquer refeição fora
 | desse conjunto é rejeitada na escrita (fronteira de validação).
 */

it('reconhece as 6 refeições obrigatórias do cronograma diário', function () {
    $expected = ['breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner', 'supper'];

    expect(MealType::values())
        ->toBe($expected)
        ->and(count(MealType::cases()))->toBe(6);
});

it('aceita uma prescrição que contempla as 6 refeições obrigatórias em um dia', function () {
    $meals = [
        ['meal_type' => 'breakfast', 'scheduled_time' => '07:30'],
        ['meal_type' => 'morning_snack', 'scheduled_time' => '10:30'],
        ['meal_type' => 'lunch', 'scheduled_time' => '12:30'],
        ['meal_type' => 'afternoon_snack', 'scheduled_time' => '15:30'],
        ['meal_type' => 'dinner', 'scheduled_time' => '19:00'],
        ['meal_type' => 'supper', 'scheduled_time' => '21:30'],
    ];

    $response = $this->actingAs($this->admin)
        ->postJson('/api/nutritional-prescriptions', [
            'resident_id' => $this->resident->id,
            'diet_type' => DietType::General->value,
            'route' => 'oral',
            'thickening_level' => 'none',
            'caloric_target_kcal' => 2000,
            'hydration_target_ml' => 2000,
            'valid_from' => now()->toDateString(),
            'meals' => $meals,
        ]);

    $response->assertCreated();
    $this->assertDatabaseHas('prescribed_meals', [
        'nutritional_prescription_id' => $response->json('data.id'),
        'meal_type' => 'lunch',
    ]);
});

it('rejeita uma refeição fora do conjunto obrigatório de 6 tipos (422)', function () {
    $response = $this->actingAs($this->admin)
        ->postJson('/api/nutritional-prescriptions', [
            'resident_id' => $this->resident->id,
            'diet_type' => DietType::General->value,
            'route' => 'oral',
            'thickening_level' => 'none',
            'valid_from' => now()->toDateString(),
            'meals' => [
                ['meal_type' => 'brunch', 'scheduled_time' => '11:00'], // inválido
            ],
        ]);

    $response->assertStatus(422);
    $response->assertInvalid('meals.0.meal_type');
});

/*
 |--------------------------------------------------------------------------
 | Rastreabilidade / LGPD — eliminação física proibida (SoftDeletes + autor)
 |--------------------------------------------------------------------------
 | Prescrições, registos de ingestão e hidratação nunca são apagados
 | fisicamente: usam SoftDeletes e o autor da eliminação fica registado
 * no log de auditoria (RecordModified → audit_logs).
 |
 | NOTA: MealIngestionLog e HydrationLog não expõem endpoint DELETE na API
 | (TASK-309 limitou-se a registos), pelo que não podem ser eliminados. A
 | obrigação de SoftDeletes e ausência de DELETE é assegurada abaixo.
 */

it('NutritionalPrescription usa SoftDeletes', function () {
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(NutritionalPrescription::class)))
        ->toBeTrue();
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(MealIngestionLog::class)))
        ->toBeTrue();
    expect(in_array('Illuminate\\Database\\Eloquent\\SoftDeletes', class_uses_recursive(HydrationLog::class)))
        ->toBeTrue();
});

it('eliminação de prescrição é um soft-delete (não físico) e regista o autor', function () {
    $prescription = NutritionalPrescription::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
    ]);

    $this->actingAs($this->admin)
        ->deleteJson("/api/nutritional-prescriptions/{$prescription->id}")
        ->assertStatus(200);

    // Registo mantido na base (soft-delete), não físico.
    $this->assertDatabaseHas('nutritional_prescriptions', ['id' => $prescription->id]);
    $this->assertSoftDeleted('nutritional_prescriptions', ['id' => $prescription->id]);

    // Autor da eliminação registado no log de auditoria (action: delete).
    $this->assertDatabaseHas('audit_logs', [
        'user_id' => $this->admin->id,
        'resident_id' => $this->resident->id,
        'model_type' => NutritionalPrescription::class,
        'model_id' => $prescription->id,
        'action' => 'delete',
    ]);
});

it('MealIngestionLog e HydrationLog não expõem endpoint DELETE (não podem ser eliminados)', function () {
    $ingestion = MealIngestionLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->admin->id,
        'ingestion_status' => 'full_100',
    ]);
    $hydration = HydrationLog::factory()->create([
        'facility_id' => $this->facility->id,
        'resident_id' => $this->resident->id,
        'logged_by_user_id' => $this->admin->id,
        'amount_ml' => 200,
    ]);

    // DELETE sobre o recurso coleção não existe → 404 (nem físico, nem soft).
    $this->actingAs($this->admin)->deleteJson("/api/caregiver/meal-ingestions/{$ingestion->id}")->assertStatus(404);
    $this->actingAs($this->admin)->deleteJson("/api/caregiver/hydrations/{$hydration->id}")->assertStatus(404);

    // Registos mantidos intactos.
    $this->assertDatabaseHas('meal_ingestion_logs', ['id' => $ingestion->id, 'deleted_at' => null]);
    $this->assertDatabaseHas('hydration_logs', ['id' => $hydration->id, 'deleted_at' => null]);
});
