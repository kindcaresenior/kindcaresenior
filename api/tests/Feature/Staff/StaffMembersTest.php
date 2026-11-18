<?php

use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

it('blocks the members list for guests', function () {
    $this->getJson('/api/staff/members')->assertStatus(401);
});

it('lists the active staff of the facility ordered by name', function () {
    $admin = User::factory()->withRole('admin')->create(['name' => 'Carlos Admin']);
    User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id, 'name' => 'Ana Enfermeira']);
    User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id, 'name' => 'Bia Cuidadora']);
    User::factory()->withRole('nutritionist')->create(['facility_id' => $admin->facility_id, 'name' => 'Davi Nutri']);
    User::factory()->withRole('kitchen')->create(['facility_id' => $admin->facility_id, 'name' => 'Eva Cozinha']);

    $response = $this->actingAs($admin)->getJson('/api/staff/members');

    $response->assertOk();
    expect(collect($response->json('data'))->pluck('name')->all())
        ->toBe(['Ana Enfermeira', 'Bia Cuidadora', 'Carlos Admin', 'Davi Nutri', 'Eva Cozinha']);
});

it('includes the admin themselves (an admin can have a schedule too)', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->getJson('/api/staff/members')
        ->assertOk()
        ->assertJsonPath('data.0.id', $admin->id)
        ->assertJsonPath('data.0.roles.0', 'admin')
        ->assertJsonPath('data.0.employee', null);
});

it('leaves out relatives, inactive and deleted users and other facilities', function () {
    $admin = User::factory()->withRole('admin')->create();
    User::factory()->withRole('familiar')->create(['facility_id' => $admin->facility_id, 'name' => 'Parente']);
    User::factory()->inactive()->withRole('nurse')->create(['facility_id' => $admin->facility_id, 'name' => 'Inativa']);
    User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id, 'name' => 'Removido'])->delete();
    User::factory()->withRole('caregiver')->create(['name' => 'De Outra Unidade']);

    $names = collect($this->actingAs($admin)->getJson('/api/staff/members')->json('data'))->pluck('name');

    expect($names->all())->toBe([$admin->name]);
});

it('shows the position and registry of users that have an employee record', function () {
    $admin = User::factory()->withRole('admin')->create();
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id, 'name' => 'Ana']);
    $position = EmployeePosition::factory()->create(['name' => 'Enfermeira']);
    $employee = Employee::factory()->create([
        'facility_id' => $admin->facility_id,
        'user_id' => $nurse->id,
        'position_id' => $position->id,
        'registry' => 'COREN 123',
    ]);

    $member = collect($this->actingAs($admin)->getJson('/api/staff/members')->json('data'))
        ->firstWhere('id', $nurse->id);

    expect($member['employee'])->toBe(['id' => $employee->id, 'position' => 'Enfermeira', 'registry' => 'COREN 123']);
});

it('does not expose private fields', function () {
    $admin = User::factory()->withRole('admin')->create();

    $member = $this->actingAs($admin)->getJson('/api/staff/members')->json('data.0');

    expect(array_keys($member))->toBe(['id', 'name', 'photo_url', 'roles', 'employee'])
        ->and($member)->not->toHaveKeys(['email', 'password', 'phone', 'facility_id']);
});

it('lets only admin and nurse list the members', function (string $role, int $status) {
    $actor = User::factory()->withRole($role)->create();

    $this->actingAs($actor)->getJson('/api/staff/members')->assertStatus($status);
})->with([
    'admin' => ['admin', 200],
    'nurse' => ['nurse', 200],
    'caregiver' => ['caregiver', 403],
    'nutritionist' => ['nutritionist', 403],
    'kitchen' => ['kitchen', 403],
    'familiar' => ['familiar', 403],
]);

it('a nurse sees the whole facility, not only herself', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    User::factory()->withRole('caregiver')->count(2)->create(['facility_id' => $nurse->facility_id]);

    $this->actingAs($nurse)->getJson('/api/staff/members')->assertOk()->assertJsonCount(3, 'data');
});
