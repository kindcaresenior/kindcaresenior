<?php

use App\Enums\Status;
use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

it('rejects an inactive user with a valid token', function () {
    $user = User::factory()->withRole('caregiver')->create(['status' => 'inactive']);
    $token = $user->createToken('test')->plainTextToken;

    $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
});

it('revokes all tokens when an administrator deactivates a user', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $token = $user->createToken('first')->plainTextToken;
    $user->createToken('second');

    $this->actingAs($admin)->putJson("/api/users/{$user->id}", ['status' => 'inactive'])->assertOk();
    expect($user->tokens()->count())->toBe(0);
    auth()->forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
    $this->withToken($token)->getJson('/api/residents')->assertUnauthorized();
});

it('deactivates the linked user and revokes tokens despite access enabled', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'status' => 'active']);
    $token = $user->createToken('first')->plainTextToken;

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", [
        'status' => 'inactive', 'access_enabled' => true,
    ])->assertOk();
    expect($user->refresh()->status)->toBe(Status::Inactive)
        ->and($user->tokens()->count())->toBe(0);
    auth()->forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertUnauthorized();

    $this->withoutToken()->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['status' => 'active'])->assertOk();
    expect($user->refresh()->status)->toBe(Status::Inactive);
    $this->putJson("/api/employees/{$employee->id}", ['access_enabled' => true, 'role' => 'caregiver'])->assertOk();
    expect($user->refresh()->status)->toBe(Status::Active)
        ->and($user->tokens()->count())->toBe(0);
});

it('deactivates a linked user without changing the employee status', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'status' => 'active']);
    $user->createToken('test');

    $this->actingAs($admin)->putJson("/api/users/{$user->id}", ['status' => 'inactive'])->assertOk();
    expect($user->refresh()->status)->toBe(Status::Inactive)
        ->and($user->tokens()->count())->toBe(0)
        ->and($employee->refresh()->status)->toBe(Status::Active);
});

it('revokes access when an employee is deleted', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id]);
    $token = $user->createToken('test')->plainTextToken;

    $this->actingAs($admin)->deleteJson("/api/employees/{$employee->id}")->assertOk();
    expect($user->refresh()->status)->toBe(Status::Inactive)
        ->and($user->tokens()->count())->toBe(0);
    auth()->forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
});

it('revokes tokens when access is disabled from the employee record', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'status' => 'active']);
    $token = $user->createToken('test')->plainTextToken;

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['access_enabled' => false])->assertOk();
    expect($user->refresh()->status)->toBe(Status::Inactive)
        ->and($user->tokens()->count())->toBe(0);
    auth()->forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
});

it('does not create access for an inactive employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['user_id' => null, 'status' => 'inactive']);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", [
        'access_enabled' => true,
    ])->assertOk();
    expect($employee->refresh()->user_id)->toBeNull();
});

it('creates an inactive employee without access even when access is enabled', function () {
    $admin = User::factory()->withRole('admin')->create();
    $usersBefore = User::count();

    $response = $this->actingAs($admin)->postJson('/api/employees', [
        'name' => 'Inactive Hire',
        'email' => 'inactive.hire@example.com',
        'cpf' => '52998224725',
        'birth_date' => '1990-01-01',
        'position_id' => EmployeePosition::factory()->create()->id,
        'status' => 'inactive',
        'access_enabled' => true,
    ]);

    $response->assertCreated();
    expect($response->json('data.user_id'))->toBeNull()
        ->and($response->json('data.access'))->toBeNull()
        ->and(User::count())->toBe($usersBefore);
});

it('preserves access when a nurse from another facility tries to deactivate an employee', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create([
        'user_id' => $user->id, 'facility_id' => $user->facility_id, 'status' => 'active',
    ]);
    $user->createToken('test');
    expect($nurse->facility_id)->not->toBe($employee->facility_id);

    $this->actingAs($nurse)->putJson("/api/employees/{$employee->id}", ['status' => 'inactive'])->assertForbidden();
    $this->deleteJson("/api/employees/{$employee->id}")->assertForbidden();
    expect($user->refresh()->status)->toBe(Status::Active)
        ->and($user->tokens()->count())->toBe(1)
        ->and($employee->refresh()->status)->toBe(Status::Active)
        ->and($employee->trashed())->toBeFalse();
});

it('allows an administrator to revoke access for employees in another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'facility_id' => $user->facility_id]);
    $user->createToken('test');
    expect($admin->facility_id)->not->toBe($employee->facility_id);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['status' => 'inactive'])->assertOk();
    expect($user->refresh()->status)->toBe(Status::Inactive)
        ->and($user->tokens()->count())->toBe(0);
});

it('allows an administrator to delete an employee in another facility and revoke access', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'facility_id' => $user->facility_id]);
    $token = $user->createToken('test')->plainTextToken;
    expect($admin->facility_id)->not->toBe($employee->facility_id);

    $this->actingAs($admin)->deleteJson("/api/employees/{$employee->id}")->assertOk();
    expect($employee->refresh()->trashed())->toBeTrue()
        ->and($user->refresh()->status)->toBe(Status::Inactive)
        ->and($user->tokens()->count())->toBe(0);
    auth()->forgetGuards();
    $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
});
