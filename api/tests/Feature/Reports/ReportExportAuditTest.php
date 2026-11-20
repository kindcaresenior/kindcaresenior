<?php

use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    Carbon::setTestNow('2026-10-19 12:00:00');
    $this->seed(PermissionSeeder::class);

    $this->facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->nutritionist = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facility->id]);
});

it('registra um RecordAccessed de exportação por relatório antes do stream', function () {
    Event::fake([RecordAccessed::class]);

    $matrix = [
        '/api/reports/occupancy/export' => 'occupancy',
        '/api/reports/medication-adherence/export' => 'medication-adherence',
        '/api/reports/stock/export' => 'stock',
        '/api/reports/nutrition/export' => 'nutrition',
    ];

    foreach ($matrix as $path => $slug) {
        $this->actingAs($this->admin)->get($path)->assertStatus(200);

        Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) use ($slug) {
            return $event->modelClass === "report.{$slug}"
                && $event->modelId === null
                && $event->residentId === null
                && $event->userId === (string) $this->admin->id
                && $event->action === 'export';
        });
    }
});

it('persiste a auditoria de exportação em audit_logs sem model_id', function () {
    // No Event::fake(): the listener really inserts into audit_logs, which is
    // what failed with "Incorrect integer value: 'stock' for column 'model_id'".
    $matrix = [
        '/api/reports/occupancy/export' => 'occupancy',
        '/api/reports/medication-adherence/export' => 'medication-adherence',
        '/api/reports/stock/export' => 'stock',
        '/api/reports/nutrition/export' => 'nutrition',
    ];

    foreach ($matrix as $path => $slug) {
        $this->actingAs($this->admin)->get($path)->assertStatus(200);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->admin->id,
            'model_type' => "report.{$slug}",
            'model_id' => null,
            'action' => 'export',
        ]);
    }
});

it('não registra auditoria no endpoint JSON, apenas na exportação', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->admin)->getJson('/api/reports/occupancy')->assertStatus(200);

    Event::assertNotDispatched(RecordAccessed::class);
});

it('permite filtrar o histórico de auditoria pela ação export', function () {
    $this->actingAs($this->admin)->getJson('/api/dashboard/history?action=export')
        ->assertStatus(200);

    // The action list now includes export; an unknown action is still rejected.
    $this->actingAs($this->admin)->getJson('/api/dashboard/history?action=print')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['action']);
});

it('aplica a mesma capacidade da policy em cada relatório', function () {
    // viewOccupancy/viewMedicationAdherence/viewStock: admin + nurse only.
    $this->actingAs($this->nurse)->getJson('/api/reports/occupancy')->assertStatus(200);
    $this->actingAs($this->nurse)->getJson('/api/reports/medication-adherence')->assertStatus(200);
    $this->actingAs($this->nurse)->getJson('/api/reports/stock')->assertStatus(200);
    $this->actingAs($this->nurse)->getJson('/api/reports/nutrition')->assertStatus(200);

    // viewNutrition also allows the nutritionist.
    $this->actingAs($this->nutritionist)->getJson('/api/reports/nutrition')->assertStatus(200);

    // Export mirrors the JSON ability, with no separate export permission.
    $this->actingAs($this->nurse)->get('/api/reports/occupancy/export')->assertStatus(200);
    $this->actingAs($this->nutritionist)->get('/api/reports/stock/export')->assertStatus(403);
    $this->actingAs($this->nurse)->get('/api/reports/nutrition/export')->assertStatus(200);
});
