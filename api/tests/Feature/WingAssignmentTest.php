<?php

use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use App\Models\Wing;
use App\Services\EmployeeService;
use App\Services\ResidentService;
use Database\Seeders\EmployeePositionSeeder;
use Database\Seeders\PermissionSeeder;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->seed(EmployeePositionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->wingA = Wing::factory()->create(['facility_id' => $this->facilityA->id, 'name' => 'Ala A']);
    $this->wingB = Wing::factory()->create(['facility_id' => $this->facilityB->id, 'name' => 'Ala B']);
});

function wingEmployeePayload(array $overrides = []): array
{
    return [
        'name' => 'Beto Lima',
        'email' => 'beto.lima@kindcaresenior.com',
        'cpf' => '52998224725',
        'birth_date' => '1988-08-15',
        'position_id' => EmployeePosition::query()->value('id'),
        'status' => 'active',
        ...$overrides,
    ];
}

/* ---------- Employee wing ---------- */

it('rejects a wing of another facility when creating an employee', function () {
    $this->actingAs($this->nurse)
        ->postJson('/api/employees', wingEmployeePayload(['wing_id' => $this->wingB->id]))
        ->assertStatus(422)
        ->assertJsonValidationErrors('wing_id');
});

it('accepts a wing of the facility an admin creates the employee in', function () {
    $response = $this->actingAs($this->admin)->postJson('/api/employees', wingEmployeePayload([
        'facility_id' => $this->facilityB->id,
        'wing_id' => $this->wingB->id,
    ]));

    $response->assertStatus(201);
    expect($response->json('data.wing.id'))->toBe($this->wingB->id);
});

it('rejects a wing of another facility when updating an employee', function () {
    $employee = Employee::factory()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->admin)
        ->putJson("/api/employees/{$employee->id}", ['wing_id' => $this->wingB->id])
        ->assertStatus(422)
        ->assertJsonValidationErrors('wing_id');
});

it('clears the wing when an admin moves the employee to another facility', function () {
    $employee = Employee::factory()->create(['facility_id' => $this->facilityA->id, 'wing_id' => $this->wingA->id]);

    $this->actingAs($this->admin)
        ->putJson("/api/employees/{$employee->id}", ['facility_id' => $this->facilityB->id])
        ->assertStatus(200);

    expect($employee->refresh()->facility_id)->toBe($this->facilityB->id)
        ->and($employee->wing_id)->toBeNull();
});

it('keeps a wing of the new facility sent with the move', function () {
    $employee = Employee::factory()->create(['facility_id' => $this->facilityA->id, 'wing_id' => $this->wingA->id]);

    $this->actingAs($this->admin)
        ->putJson("/api/employees/{$employee->id}", ['facility_id' => $this->facilityB->id, 'wing_id' => $this->wingB->id])
        ->assertStatus(200);

    expect($employee->refresh()->wing_id)->toBe($this->wingB->id);
});

it('rejects a wing of the old facility sent with the move', function () {
    $employee = Employee::factory()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->admin)
        ->putJson("/api/employees/{$employee->id}", ['facility_id' => $this->facilityB->id, 'wing_id' => $this->wingA->id])
        ->assertStatus(422)
        ->assertJsonValidationErrors('wing_id');
});

it('clears the employee wing when the linked user is moved', function () {
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $employee = Employee::factory()->create([
        'facility_id' => $this->facilityA->id,
        'user_id' => $user->id,
        'wing_id' => $this->wingA->id,
    ]);

    $this->actingAs($this->admin)
        ->putJson("/api/users/{$user->id}", ['facility_id' => $this->facilityB->id])
        ->assertStatus(200);

    expect($employee->refresh()->wing_id)->toBeNull();
});

/* ---------- GET /wings?facility_id ---------- */

it('lets an admin list the wings of another facility', function () {
    $response = $this->actingAs($this->admin)->getJson("/api/wings?facility_id={$this->facilityB->id}");

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id')->all())->toBe([$this->wingB->id]);
});

it('ignores facility_id on the wing list for other roles', function () {
    $response = $this->actingAs($this->nurse)->getJson("/api/wings?facility_id={$this->facilityB->id}");

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id')->all())->toBe([$this->wingA->id]);
});

/* ---------- Resident wing ---------- */

it('saves, changes and removes the wing of a resident', function () {
    $other = Wing::factory()->create(['facility_id' => $this->facilityA->id]);

    $created = $this->actingAs($this->nurse)->postJson('/api/residents', [
        'name' => 'Laís Moura',
        'birth_date' => '1940-02-10',
        'wing_id' => $this->wingA->id,
    ]);
    $created->assertStatus(201)
        ->assertJsonPath('data.wing.id', $this->wingA->id)
        ->assertJsonPath('data.wing.name', 'Ala A');
    $id = $created->json('data.id');

    $this->actingAs($this->nurse)->putJson("/api/residents/{$id}", ['wing_id' => $other->id])
        ->assertStatus(200)
        ->assertJsonPath('data.wing.id', $other->id);

    $this->actingAs($this->nurse)->putJson("/api/residents/{$id}", ['wing_id' => null])
        ->assertStatus(200)
        ->assertJsonPath('data.wing', null);
});

it('rejects a wing of another facility for a resident', function () {
    $resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->nurse)
        ->putJson("/api/residents/{$resident->id}", ['wing_id' => $this->wingB->id])
        ->assertStatus(422)
        ->assertJsonValidationErrors('wing_id');
});

it('rejects an inactive wing for a new resident', function () {
    $inactive = Wing::factory()->inactive()->create(['facility_id' => $this->facilityA->id]);

    $this->actingAs($this->nurse)->postJson('/api/residents', [
        'name' => 'Laís Moura',
        'birth_date' => '1940-02-10',
        'wing_id' => $inactive->id,
    ])->assertStatus(422)->assertJsonValidationErrors('wing_id');
});

it('returns the wing on the resident list and detail, or null without one', function () {
    $withWing = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'wing_id' => $this->wingA->id]);
    $withoutWing = Resident::factory()->create(['facility_id' => $this->facilityA->id]);

    $list = collect($this->actingAs($this->admin)->getJson('/api/residents')->json('data'))->keyBy('id');
    expect($list[$withWing->id]['wing'])->toBe(['id' => $this->wingA->id, 'name' => 'Ala A', 'type' => 'wing', 'floor' => $this->wingA->floor])
        ->and($list[$withoutWing->id]['wing'])->toBeNull();

    $this->actingAs($this->admin)->getJson("/api/residents/{$withWing->id}")
        ->assertJsonPath('data.wing.id', $this->wingA->id);
});

/* ---------- Wing status (admin only) ---------- */

it('prevents a nurse from deactivating a wing through update', function () {
    $this->actingAs($this->nurse)
        ->putJson("/api/wings/{$this->wingA->id}", ['name' => 'Ala A2', 'status' => 'inactive'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('status');

    expect($this->wingA->refresh()->status->value)->toBe('active')
        ->and($this->wingA->name)->toBe('Ala A');
});

it('prevents a nurse from creating an inactive wing', function () {
    $this->actingAs($this->nurse)
        ->postJson('/api/wings', ['name' => 'Ala Nova', 'status' => 'inactive'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('status');
});

it('lets a nurse edit a wing without sending the status', function () {
    $this->actingAs($this->nurse)
        ->putJson("/api/wings/{$this->wingA->id}", ['name' => 'Ala A2', 'floor' => '1º andar'])
        ->assertStatus(200)
        ->assertJsonPath('data.status', 'active');
});

it('lets an admin change the wing status through update', function () {
    $this->actingAs($this->admin)
        ->putJson("/api/wings/{$this->wingA->id}", ['status' => 'inactive'])
        ->assertStatus(200)
        ->assertJsonPath('data.status', 'inactive');
});

it('rejects an assignment if the wing was detached after request validation', function () {
    $resident = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $employee = Employee::factory()->create(['facility_id' => $this->facilityA->id]);
    $data = ['wing_id' => $this->wingA->id];
    $this->wingA->update(['facility_id' => null]);

    expect(fn () => app(ResidentService::class)->update($resident, $data))
        ->toThrow(ValidationException::class);
    expect(fn () => app(EmployeeService::class)->update($this->admin, $employee, $data))
        ->toThrow(ValidationException::class);
    expect($resident->refresh()->wing_id)->toBeNull()
        ->and($employee->refresh()->wing_id)->toBeNull();
});
