<?php

use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->admin = User::factory()->withRole('admin')->create();
});

function employeeIn(User $admin, array $attributes = []): Employee
{
    return Employee::factory()->create(['facility_id' => $admin->facility_id, ...$attributes]);
}

it('pages 25 employees in alphabetical order', function () {
    foreach (range(1, 25) as $index) {
        employeeIn($this->admin, ['name' => sprintf('Employee %02d', 26 - $index)]);
    }

    $first = $this->actingAs($this->admin)->getJson('/api/employees')->assertOk();
    expect($first->json('meta.total'))->toBe(25)
        ->and($first->json('meta.last_page'))->toBe(2)
        ->and($first->json('data.0.name'))->toBe('Employee 01')
        ->and($first->json('data.19.name'))->toBe('Employee 20');

    $second = $this->getJson('/api/employees?page=2')->assertOk();
    expect(collect($second->json('data'))->pluck('name')->all())
        ->toBe(['Employee 21', 'Employee 22', 'Employee 23', 'Employee 24', 'Employee 25']);
});

it('searches by name, email and CPF', function () {
    employeeIn($this->admin, ['name' => 'Maria Souza', 'email' => 'maria@example.com', 'cpf' => '52998224725']);
    employeeIn($this->admin, ['name' => 'João Lima', 'email' => 'joao@example.com', 'cpf' => '11144477735']);

    $names = fn (string $query) => collect($this->getJson('/api/employees?'.http_build_query(['search' => $query]))
        ->assertOk()->json('data'))->pluck('name')->all();

    $this->actingAs($this->admin);
    expect($names('souza'))->toBe(['Maria Souza'])
        ->and($names('joao@'))->toBe(['João Lima'])
        ->and($names('529982'))->toBe(['Maria Souza'])
        ->and($names('111.444.777-35'))->toBe(['João Lima'])
        ->and($names('%'))->toBe([]);
});

it('does not match CPFs with the digits of an email search', function () {
    employeeIn($this->admin, ['name' => 'Ana', 'email' => 'ana1@example.com', 'cpf' => '52998224725']);
    employeeIn($this->admin, ['name' => 'Bruno', 'email' => 'bruno@example.com', 'cpf' => '11144477735']);

    $this->actingAs($this->admin)->getJson('/api/employees?search=ana1')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Ana');
});

it('filters by status and position, alone or combined', function () {
    $nurse = EmployeePosition::factory()->create();
    $caregiver = EmployeePosition::factory()->create();
    employeeIn($this->admin, ['name' => 'Active Nurse', 'position_id' => $nurse->id, 'status' => 'active']);
    employeeIn($this->admin, ['name' => 'Inactive Nurse', 'position_id' => $nurse->id, 'status' => 'inactive']);
    employeeIn($this->admin, ['name' => 'Active Caregiver', 'position_id' => $caregiver->id, 'status' => 'active']);

    $names = fn (array $query) => collect($this->getJson('/api/employees?'.http_build_query($query))
        ->assertOk()->json('data'))->pluck('name')->all();

    $this->actingAs($this->admin);
    expect($names(['status' => 'inactive']))->toBe(['Inactive Nurse'])
        ->and($names(['position_id' => $nurse->id]))->toBe(['Active Nurse', 'Inactive Nurse'])
        ->and($names(['position_id' => $nurse->id, 'status' => 'active']))->toBe(['Active Nurse'])
        ->and($names(['search' => 'caregiver', 'status' => 'active']))->toBe(['Active Caregiver']);
});

it('never returns employees from another facility through the filters', function () {
    $position = EmployeePosition::factory()->create();
    employeeIn($this->admin, ['name' => 'Own Maria', 'position_id' => $position->id]);
    Employee::factory()->create(['name' => 'Other Maria', 'position_id' => $position->id]);
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->admin->facility_id]);

    $names = fn (array $query) => collect($this->getJson('/api/employees?'.http_build_query($query))
        ->assertOk()->json('data'))->pluck('name')->all();

    $this->actingAs($nurse);
    expect($names(['search' => 'Maria', 'position_id' => $position->id, 'status' => 'active']))->toBe(['Own Maria']);
});

it('validates the list filters', function () {
    $this->actingAs($this->admin)->getJson('/api/employees?status=archived&page=0')
        ->assertUnprocessable()->assertJsonValidationErrors(['status', 'page']);
});
