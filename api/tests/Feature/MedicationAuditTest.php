<?php

namespace Tests\Feature;

use App\Enums\MedicationStatus;
use App\Models\AuditLog;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->medicationA = Medication::factory()->create(['facility_id' => $this->facilityA->id]);
});

it('GET medications gera linha de auditoria (view, sem residente)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications');

    $response->assertStatus(200);

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_type)->toBe(Medication::class)
        ->and($log->model_id)->toBeNull()
        ->and($log->resident_id)->toBeNull()
        ->and($log->user_id)->toBe($this->adminA->id)
        ->and($log->action)->toBe('view');
});

it('GET medication individual gera linha de auditoria (view)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_id)->toBe($this->medicationA->id)
        ->and($log->resident_id)->toBeNull()
        ->and($log->user_id)->toBe($this->adminA->id)
        ->and($log->action)->toBe('view');
});

it('POST medications gera linha de auditoria (create)', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/medications', [
        'name' => 'Losartana 50mg',
        'form' => 'oral',
        'stock_quantity' => 10,
    ]);

    $response->assertStatus(201);

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_type)->toBe(Medication::class)
        ->and($log->model_id)->not()->toBeNull()
        ->and($log->resident_id)->toBeNull()
        ->and($log->user_id)->toBe($this->adminA->id)
        ->and($log->action)->toBe('create');
});

it('PUT medications gera linha de auditoria (update)', function () {
    $response = $this->actingAs($this->adminA)->putJson('/api/medications/'.$this->medicationA->id, [
        'stock_quantity' => 25,
        'expected_stock_quantity' => $this->medicationA->stock_quantity,
        'expected_stock_unit' => $this->medicationA->stock_unit,
    ]);

    $response->assertStatus(200);

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_id)->toBe($this->medicationA->id)
        ->and($log->resident_id)->toBeNull()
        ->and($log->action)->toBe('update');
});

it('DELETE medications gera linha de auditoria (delete)', function () {
    $this->medicationA->update(['status' => MedicationStatus::Discontinued->value]);
    $this->assertDatabaseCount('audit_logs', 0);

    $response = $this->actingAs($this->adminA)->deleteJson('/api/medications/'.$this->medicationA->id);

    $response->assertStatus(200);

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_id)->toBe($this->medicationA->id)
        ->and($log->resident_id)->toBeNull()
        ->and($log->action)->toBe('delete');
});
