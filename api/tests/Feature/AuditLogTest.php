<?php

namespace Tests\Feature;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Listeners\RecordAuditLog;
use App\Models\Allergy;
use App\Models\AuditLog;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
});

it('grava linha em audit_logs ao disparar RecordAccessed diretamente', function () {
    event(new RecordAccessed(Allergy::class, 1, $this->residentA->id, $this->nurseA->id, 'view'));

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_type)->toBe(Allergy::class)
        ->and($log->model_id)->toBe(1)
        ->and($log->resident_id)->toBe($this->residentA->id)
        ->and($log->user_id)->toBe($this->nurseA->id)
        ->and($log->action)->toBe('view');
});

it('grava linha ao disparar RecordModified diretamente', function () {
    event(new RecordModified(Allergy::class, 5, $this->residentA->id, $this->nurseA->id, 'create'));

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->action)->toBe('create')
        ->and($log->model_id)->toBe(5)
        ->and($log->model_type)->toBe(Allergy::class);
});

it('GET allergies gera linha de auditoria (retroativo, via API real)', function () {
    $response = $this->actingAs($this->nurseA)
        ->getJson("/api/residents/{$this->residentA->id}/allergies");

    $response->assertStatus(200);

    $this->assertDatabaseCount('audit_logs', 1);

    $log = AuditLog::first();
    expect($log->model_type)->toBe(Allergy::class)
        ->and($log->model_id)->toBeNull()
        ->and($log->resident_id)->toBe($this->residentA->id)
        ->and($log->user_id)->toBe($this->nurseA->id)
        ->and($log->action)->toBe('view');
});

it('user_id nulo e aceito pela tabela (acao de sistema sem usuario)', function () {
    $log = AuditLog::create([
        'user_id' => null,
        'resident_id' => $this->residentA->id,
        'model_type' => Allergy::class,
        'model_id' => null,
        'action' => 'view',
        'ip_address' => null,
    ]);

    expect($log->exists)->toBeTrue();
    $this->assertDatabaseHas('audit_logs', ['id' => $log->id, 'user_id' => null]);
});

it('audit_logs nunca e alterado: sem updated_at e sem rotas de escrita', function () {
    expect(AuditLog::UPDATED_AT)->toBeNull();
    expect(Schema::hasColumn('audit_logs', 'updated_at'))->toBeFalse();

    $hasWriteRoute = collect(Route::getRoutes())->contains(
        fn ($route) => str_contains($route->uri(), 'audit')
            && in_array($route->methods()[0], ['POST', 'PUT', 'PATCH', 'DELETE'], true)
    );

    expect($hasWriteRoute)->toBeFalse();
});

it('listener implementa ShouldQueue', function () {
    expect(RecordAuditLog::class)->toImplement(ShouldQueue::class);
});
