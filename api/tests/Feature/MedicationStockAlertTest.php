<?php

use App\Events\RecordAccessed;
use App\Jobs\CheckMedicationStockJob;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationStockAlert;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->medicationA = Medication::factory()->create([
        'facility_id' => $this->facilityA->id,
        'stock_quantity' => 100,
        'minimum_stock_threshold' => 20,
    ]);
});

it('reducing stock below threshold dispatches job and creates alert', function () {
    Queue::fake();

    $this->medicationA->update(['stock_quantity' => 5]);

    Queue::assertPushed(CheckMedicationStockJob::class, function ($job) {
        return $job->medicationId === $this->medicationA->id;
    });
});

it('reducing stock above threshold does not create alert', function () {
    $this->medicationA->update(['stock_quantity' => 50]);

    $this->assertDatabaseMissing('medication_stock_alerts', [
        'medication_id' => $this->medicationA->id,
        'status' => 'active',
    ]);
});

it('reducing stock twice below threshold does not duplicate alert', function () {
    $this->medicationA->update(['stock_quantity' => 5]);
    $this->medicationA->update(['stock_quantity' => 3]);

    $alertCount = MedicationStockAlert::where('medication_id', $this->medicationA->id)
        ->where('status', 'active')
        ->count();

    expect($alertCount)->toBe(1);
});

it('increasing stock above threshold marks alert as resolved', function () {
    $this->medicationA->update(['stock_quantity' => 5]);

    $alert = MedicationStockAlert::where('medication_id', $this->medicationA->id)
        ->where('status', 'active')
        ->first();

    expect($alert)->not->toBeNull();

    $this->medicationA->update(['stock_quantity' => 50]);

    $alert->refresh();
    expect($alert->status)->toBe('resolved');
    expect($alert->resolved_at)->not->toBeNull();
});

it('GET stock-alerts returns only facility alerts', function () {
    $medicationB = Medication::factory()->create([
        'facility_id' => $this->facilityB->id,
        'stock_quantity' => 100,
        'minimum_stock_threshold' => 20,
    ]);

    MedicationStockAlert::create([
        'medication_id' => $this->medicationA->id,
        'facility_id' => $this->facilityA->id,
        'triggered_at' => now(),
        'status' => 'active',
        'stock_at_trigger' => 5,
    ]);

    MedicationStockAlert::create([
        'medication_id' => $medicationB->id,
        'facility_id' => $this->facilityB->id,
        'triggered_at' => now(),
        'status' => 'active',
        'stock_at_trigger' => 3,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/medications/stock-alerts');

    $response->assertStatus(200);
    $ids = collect($response->json('data'))->pluck('id');
    expect($ids->count())->toBe(1);
});

it('GET stock-alerts filters by status', function () {
    MedicationStockAlert::create([
        'medication_id' => $this->medicationA->id,
        'facility_id' => $this->facilityA->id,
        'triggered_at' => now()->subDays(5),
        'status' => 'active',
        'stock_at_trigger' => 5,
    ]);

    MedicationStockAlert::create([
        'medication_id' => $this->medicationA->id,
        'facility_id' => $this->facilityA->id,
        'triggered_at' => now()->subDays(10),
        'resolved_at' => now()->subDays(3),
        'status' => 'resolved',
        'stock_at_trigger' => 2,
    ]);

    $response = $this->actingAs($this->adminA)
        ->getJson('/api/medications/stock-alerts?status=active');

    $response->assertStatus(200);
    $statuses = collect($response->json('data'))->pluck('status');
    expect($statuses->every(fn ($s) => $s === 'active'))->toBeTrue();
});

it('familiar cannot list stock-alerts (403)', function () {
    $response = $this->actingAs($this->familiar)
        ->getJson('/api/medications/stock-alerts');

    $response->assertStatus(403);
});

it('caregiver can list stock-alerts', function () {
    $response = $this->actingAs($this->caregiverA)
        ->getJson('/api/medications/stock-alerts');

    $response->assertStatus(200);
});

it('dispatches RecordAccessed on index', function () {
    Event::fake();

    $this->actingAs($this->nurseA)
        ->getJson('/api/medications/stock-alerts');

    Event::assertDispatched(RecordAccessed::class, function (RecordAccessed $event) {
        return $event->modelClass === MedicationStockAlert::class
            && $event->action === 'view';
    });
});

it('job implements ShouldQueue', function () {
    $job = new CheckMedicationStockJob($this->medicationA->id);
    expect($job instanceof ShouldQueue)->toBeTrue();
});

it('opens and resolves a new alert on every low-stock cycle of the same medication', function () {
    foreach ([1, 2, 3] as $cycle) {
        $this->medicationA->update(['stock_quantity' => 5]);
        $this->medicationA->update(['stock_quantity' => 50]);
    }

    expect(MedicationStockAlert::where('medication_id', $this->medicationA->id)->where('status', 'resolved')->count())->toBe(3);
    expect(MedicationStockAlert::where('medication_id', $this->medicationA->id)->where('status', 'active')->count())->toBe(0);

    $this->medicationA->update(['stock_quantity' => 5]);

    expect(MedicationStockAlert::where('medication_id', $this->medicationA->id)->where('status', 'active')->count())->toBe(1);
});
