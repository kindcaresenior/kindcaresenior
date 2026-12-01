<?php

use App\Models\Employee;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->admin = User::factory()->withRole('admin')->create();
});

function linkedEmployee(): array
{
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create([
        'user_id' => $user->id, 'facility_id' => $user->facility_id, 'name' => $user->name, 'email' => $user->email,
    ]);

    return [$user, $employee];
}

it('updates the linked employee when the user name and email change', function () {
    [$user, $employee] = linkedEmployee();

    $this->actingAs($this->admin)->putJson("/api/users/{$user->id}", [
        'name' => 'New Name', 'email' => 'new.address@example.com',
    ])->assertOk();

    expect($employee->refresh()->name)->toBe('New Name')
        ->and($employee->email)->toBe('new.address@example.com');
});

it('rejects an email held by another employee, active or deleted, without saving anything', function (bool $deleted) {
    [$user, $employee] = linkedEmployee();
    $other = Employee::factory()->create();
    if ($deleted) {
        $other->delete();
    }
    $originalName = $user->name;
    $originalEmail = $user->email;

    $this->actingAs($this->admin)->putJson("/api/users/{$user->id}", [
        'name' => 'Changed Name', 'email' => $other->email,
    ])->assertUnprocessable()->assertJsonPath('errors.email.0', 'An employee with this email already exists.');

    expect($user->refresh()->name)->toBe($originalName)
        ->and($user->email)->toBe($originalEmail)
        ->and($employee->refresh()->name)->toBe($originalName)
        ->and($employee->email)->toBe($originalEmail);
})->with(['active employee' => false, 'deleted employee' => true]);

it('lets a user without an employee take an email held only by a deleted employee', function () {
    $user = User::factory()->withRole('caregiver')->create();
    $deleted = Employee::factory()->create();
    $deleted->delete();
    $employeesBefore = Employee::withTrashed()->count();

    $this->actingAs($this->admin)->putJson("/api/users/{$user->id}", ['email' => $deleted->email])->assertOk();

    expect($user->refresh()->email)->toBe($deleted->email)
        ->and(Employee::withTrashed()->count())->toBe($employeesBefore)
        ->and($deleted->refresh()->user_id)->toBeNull();
});

it('keeps the linked employee when only other user fields change', function () {
    [$user, $employee] = linkedEmployee();
    $updatedAt = $employee->updated_at;
    $this->travel(1)->minutes();

    $this->actingAs($this->admin)->putJson("/api/users/{$user->id}", ['phone' => '11999990000'])->assertOk();

    expect($employee->refresh()->updated_at->equalTo($updatedAt))->toBeTrue();
});
