<?php

use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\User;
use Database\Seeders\EmployeePositionSeeder;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->seed(EmployeePositionSeeder::class);
});

it('seeds the six initial positions', function () {
    $names = EmployeePosition::orderBy('name')->pluck('name')->all();

    expect($names)->toBe([
        'Cuidador',
        'Enfermeiro',
        'Fisioterapeuta',
        'Médico',
        'Nutricionista',
        'Psicólogo',
    ]);
});

it('is idempotent and does not duplicate positions when run twice', function () {
    $this->seed(EmployeePositionSeeder::class);

    expect(EmployeePosition::count())->toBe(6);
});

it('blocks employee-positions endpoints for guests', function () {
    $this->getJson('/api/employee-positions')->assertStatus(401);
    $this->postJson('/api/employee-positions', ['name' => 'Novo Cargo'])->assertStatus(401);
});

it('allows an admin to create a new position', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/employee-positions', [
        'name' => 'Enfermeiro Chefe',
        'description' => 'Coordena a equipe de enfermagem.',
    ]);

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Enfermeiro Chefe')
        ->and($response->json('data.status'))->toBe('active');
});

it('allows a nurse to view positions but not create them', function () {
    $nurse = User::factory()->withRole('nurse')->create();

    $this->actingAs($nurse)->getJson('/api/employee-positions')->assertStatus(200);
    $this->actingAs($nurse)->postJson('/api/employee-positions', ['name' => 'Novo Cargo'])->assertStatus(403);
});

it('does not allow a caregiver to list positions', function () {
    $caregiver = User::factory()->withRole('caregiver')->create();

    $this->actingAs($caregiver)->getJson('/api/employee-positions')->assertStatus(403);
});

it('rejects an invalid status', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/employee-positions', [
        'name' => 'Cargo X',
        'status' => 'archived',
    ])->assertStatus(422);
});

it('updates a position', function () {
    $admin = User::factory()->withRole('admin')->create();
    $position = EmployeePosition::where('name', 'Cuidador')->first();

    $response = $this->actingAs($admin)->putJson("/api/employee-positions/{$position->id}", [
        'name' => 'Cuidador Sênior',
        'status' => 'inactive',
    ]);

    $response->assertStatus(200);
    expect($response->json('data.name'))->toBe('Cuidador Sênior')
        ->and($response->json('data.status'))->toBe('inactive');
});

it('deactivates a position on delete instead of deleting it', function () {
    $admin = User::factory()->withRole('admin')->create();
    $position = EmployeePosition::where('name', 'Médico')->first();

    $this->actingAs($admin)->deleteJson("/api/employee-positions/{$position->id}")->assertStatus(200);

    expect($position->refresh()->status->value)->toBe('inactive')
        ->and(EmployeePosition::count())->toBe(6);
});

it('filters inactive positions out of the active listing', function () {
    $admin = User::factory()->withRole('admin')->create();
    $position = EmployeePosition::where('name', 'Médico')->first();
    $position->update(['status' => 'inactive']);

    $active = $this->actingAs($admin)->getJson('/api/employee-positions?active=true');
    $active->assertStatus(200);
    expect(collect($active->json('data'))->pluck('name'))->not->toContain('Médico');

    $all = $this->actingAs($admin)->getJson('/api/employee-positions');
    $all->assertStatus(200);
    expect(collect($all->json('data'))->pluck('name'))->toContain('Médico');
});

it('associates a position with an employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $position = EmployeePosition::where('name', 'Cuidador')->first();

    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'position_id' => $position->id]);

    $response = $this->actingAs($admin)->getJson("/api/employees/{$employee->id}");

    $response->assertStatus(200);
    expect($response->json('data.position.id'))->toBe($position->id)
        ->and($response->json('data.position.name'))->toBe('Cuidador');
});

it('seeds a code for each initial position', function () {
    expect(EmployeePosition::orderBy('name')->get()->mapWithKeys(fn ($p) => [$p->name => $p->code?->value])->all())
        ->toBe([
            'Cuidador' => 'caregiver',
            'Enfermeiro' => 'nurse',
            'Fisioterapeuta' => 'physiotherapist',
            'Médico' => 'doctor',
            'Nutricionista' => 'nutritionist',
            'Psicólogo' => 'psychologist',
        ]);
});

it('backfills the code of the seeded names, ignoring accents, case and spaces', function () {
    EmployeePosition::query()->delete();
    $names = [' MEDICO ' => 'doctor', 'enfermeiro' => 'nurse', 'Psicologo' => 'psychologist', 'Técnico de enfermagem' => null];
    foreach (array_keys($names) as $name) {
        DB::table('employee_positions')->insert(['name' => $name, 'status' => 'active']);
    }
    $kept = EmployeePosition::factory()->create(['name' => 'Cuidador', 'code' => 'nurse']);

    $migration = require database_path('migrations/2026_12_01_000002_backfill_employee_position_codes.php');
    $migration->up();
    $migration->up();

    foreach ($names as $name => $code) {
        expect(DB::table('employee_positions')->where('name', $name)->value('code'))->toBe($code);
    }
    // A code already set is never overwritten.
    expect($kept->refresh()->code->value)->toBe('nurse');
});

it('creates and updates a position with a code, shared by more than one position', function () {
    $admin = User::factory()->withRole('admin')->create();

    $created = $this->actingAs($admin)->postJson('/api/employee-positions', [
        'name' => 'Técnico de enfermagem',
        'code' => 'nurse',
    ])->assertStatus(201);
    expect($created->json('data.code'))->toBe('nurse');

    $id = $created->json('data.id');
    $this->actingAs($admin)->putJson("/api/employee-positions/{$id}", ['code' => 'caregiver'])
        ->assertOk()->assertJsonPath('data.code', 'caregiver');
    $this->actingAs($admin)->putJson("/api/employee-positions/{$id}", ['code' => null])
        ->assertOk()->assertJsonPath('data.code', null);
    $this->actingAs($admin)->putJson("/api/employee-positions/{$id}", ['code' => 'nurse'])->assertOk();

    expect(EmployeePosition::where('code', 'nurse')->count())->toBe(2);
});

it('rejects an unknown position code', function () {
    $admin = User::factory()->withRole('admin')->create();
    $position = EmployeePosition::where('name', 'Cuidador')->first();

    $this->actingAs($admin)->postJson('/api/employee-positions', ['name' => 'Cargo X', 'code' => 'other'])
        ->assertStatus(422)->assertJsonValidationErrors('code');
    $this->actingAs($admin)->putJson("/api/employee-positions/{$position->id}", ['code' => 'enfermeiro'])
        ->assertStatus(422)->assertJsonValidationErrors('code');
});

it('returns the position code inside the employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $position = EmployeePosition::where('name', 'Enfermeiro')->first();
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'position_id' => $position->id]);

    $this->actingAs($admin)->getJson("/api/employees/{$employee->id}")
        ->assertOk()
        ->assertJsonPath('data.position', ['id' => $position->id, 'name' => 'Enfermeiro', 'code' => 'nurse']);
});
