<?php

use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function linkEmployeePayload(string $email): array
{
    return [
        'name' => 'Employee Name', 'email' => $email, 'cpf' => '52998224725',
        'birth_date' => '1990-01-01', 'position_id' => EmployeePosition::factory()->create()->id,
        'status' => 'active', 'access_enabled' => true, 'role' => 'nurse',
    ];
}

it('asks to link an existing user without a password and preserves the password on confirmation', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id, 'password' => 'original-password']);
    $payload = linkEmployeePayload($user->email);

    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertStatus(409)->assertJsonPath('user.id', $user->id);
    $this->postJson('/api/employees', [...$payload, 'password' => 'short'])->assertStatus(409)->assertJsonPath('user.id', $user->id);
    $withoutRole = $payload;
    unset($withoutRole['role']);
    $this->postJson('/api/employees', $withoutRole)->assertStatus(409)->assertJsonPath('user.id', $user->id);
    expect(Employee::count())->toBe(0);
    $this->postJson('/api/employees', [...$payload, 'link_user_id' => $user->id, 'password' => 'short'])->assertCreated()->assertJsonPath('data.user_id', $user->id);
    expect($user->refresh()->name)->toBe('Employee Name')
        ->and($user->hasRole('nurse'))->toBeTrue()
        ->and(Hash::check('original-password', $user->password))->toBeTrue()
        ->and($user->password_must_change)->toBeFalse()
        ->and($user->temporary_password_expires_at)->toBeNull();
});

it('assigns both nursing roles when linking a head nurse', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $payload = [...linkEmployeePayload($user->email), 'link_user_id' => $user->id, 'role' => 'head_nurse'];

    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertCreated()->assertJsonPath('data.access.role', 'head_nurse');
    expect($user->refresh()->hasRole('head_nurse'))->toBeTrue()->and($user->hasRole('nurse'))->toBeTrue();
});

it('requires a password when creating a new account', function () {
    $admin = User::factory()->withRole('admin')->create();
    $this->actingAs($admin)->postJson('/api/employees', linkEmployeePayload('new@example.com'))->assertUnprocessable()->assertJsonValidationErrors('password');
    expect(Employee::count())->toBe(0);
});

it('applies the access validation to integer boolean input', function () {
    $admin = User::factory()->withRole('admin')->create();
    $payload = [...linkEmployeePayload('new@example.com'), 'access_enabled' => 1];
    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertUnprocessable()->assertJsonValidationErrors('password');
    $this->postJson('/api/employees', [...$payload, 'password' => 'passagem de turno no jardim'])->assertCreated()->assertJsonPath('data.access.role', 'nurse');
});

it('rejects self linking and cross facility candidates', function () {
    $admin = User::factory()->withRole('admin')->create();
    $this->actingAs($admin)->postJson('/api/employees', linkEmployeePayload($admin->email))->assertUnprocessable()->assertJsonValidationErrors('email');
    $other = User::factory()->withRole('caregiver')->create();
    $this->postJson('/api/employees', linkEmployeePayload($other->email))->assertUnprocessable()->assertJsonValidationErrors('email');
});

it('links an existing employee in a partial update and retains an inactive user status', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id, 'status' => 'inactive']);
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => null]);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['email' => $user->email])->assertStatus(409);
    $this->putJson("/api/employees/{$employee->id}", ['email' => $user->email, 'link_user_id' => $user->id, 'role' => 'nurse'])
        ->assertOk()->assertJsonPath('data.user_id', $user->id);
    expect($user->refresh()->status->value)->toBe('inactive');
});

it('does not disclose a candidate to a nurse', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);
    $payload = linkEmployeePayload($user->email);
    $this->actingAs($nurse)->postJson('/api/employees', $payload)->assertForbidden()->assertJsonMissingPath('user');
    $this->postJson('/api/employees', [...$payload, 'link_user_id' => $user->id])->assertForbidden();
    $this->postJson('/api/employees', [...$payload, 'email' => 'free@example.com', 'link_user_id' => $user->id])->assertForbidden();
});

it('rejects changing a linked employee email to another user email', function () {
    $admin = User::factory()->withRole('admin')->create();
    $linked = User::factory()->withRole('caregiver')->create();
    $other = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $linked->id, 'email' => $linked->email]);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['email' => $other->email])->assertUnprocessable()->assertJsonValidationErrors('email');
    expect($employee->refresh()->email)->toBe($linked->email);
});

it('rejects a conflicting legacy employee email when the form sends it unchanged', function () {
    $admin = User::factory()->withRole('admin')->create();
    $linked = User::factory()->withRole('caregiver')->create();
    $other = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $linked->id, 'email' => $other->email]);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['email' => $other->email])
        ->assertUnprocessable()->assertJsonValidationErrors('email');
    expect($linked->refresh()->email)->not->toBe($other->email);
});

it('rejects a user email belonging to an employee but accepts the linked employee email', function () {
    $admin = User::factory()->withRole('admin')->create();
    $linked = User::factory()->withRole('caregiver')->create();
    Employee::factory()->create(['user_id' => $linked->id, 'email' => $linked->email]);

    $this->actingAs($admin)->postJson('/api/users', [
        'name' => 'Test', 'email' => $linked->email, 'password' => 'passagem de turno no jardim', 'role' => 'caregiver',
    ])->assertUnprocessable()->assertJsonValidationErrors('email');
    $this->putJson("/api/users/{$linked->id}", ['email' => $linked->email])->assertOk();

    $unlinked = Employee::factory()->create(['user_id' => null]);
    $this->postJson('/api/users', [
        'name' => 'Test', 'email' => $unlinked->email, 'password' => 'passagem de turno no jardim', 'role' => 'caregiver',
    ])->assertUnprocessable()->assertJsonPath('errors.email.0', 'An employee with this email already exists.');
});

it('rejects deleted users, existing links and mismatched confirmation ids', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $payload = linkEmployeePayload($user->email);
    $this->actingAs($admin)->postJson('/api/employees', [...$payload, 'link_user_id' => $admin->id])->assertUnprocessable()->assertJsonValidationErrors('email');
    $user->delete();
    $this->postJson('/api/employees', $payload)->assertUnprocessable()->assertJsonValidationErrors('email');
    $user->restore();
    Employee::factory()->create(['user_id' => $user->id]);
    $this->postJson('/api/employees', $payload)->assertUnprocessable()->assertJsonValidationErrors('email');
});

it('requires a role when confirming a link without creating access', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $payload = linkEmployeePayload($user->email);
    unset($payload['access_enabled'], $payload['role']);
    $this->actingAs($admin)->postJson('/api/employees', [...$payload, 'link_user_id' => $user->id])->assertUnprocessable()->assertJsonValidationErrors('role');
    expect(Employee::count())->toBe(0);
});

it('rejects an active user when the employee is inactive', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $payload = [...linkEmployeePayload($user->email), 'status' => 'inactive'];
    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertUnprocessable()->assertJsonValidationErrors('status');
    expect(Employee::count())->toBe(0);
});

it('keeps all existing roles when the selected main role is unchanged', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id]);
    $user->assignRole('caregiver');
    $payload = [...linkEmployeePayload($user->email), 'link_user_id' => $user->id];
    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertCreated();
    expect($user->refresh()->hasRole('nurse'))->toBeTrue()->and($user->hasRole('caregiver'))->toBeTrue();
});

it('asks to link an unlinked employee that already shares an email with a user', function () {
    $admin = User::factory()->withRole('admin')->create();
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id]);
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => null, 'email' => $user->email]);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['phone' => '11999990000'])->assertStatus(409);
    $this->putJson("/api/employees/{$employee->id}", ['email' => $user->email, 'access_enabled' => false])->assertStatus(409);
    $this->actingAs($nurse)->putJson("/api/employees/{$employee->id}", ['phone' => '11999990001'])->assertForbidden();
    expect($employee->refresh()->user_id)->toBeNull();

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['access_enabled' => true, 'role' => 'nurse'])
        ->assertStatus(409)->assertJsonPath('user.id', $user->id);
});

it('rejects linking an inactive unlinked employee to an active user', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $employee = Employee::factory()->create([
        'facility_id' => $admin->facility_id, 'user_id' => null, 'email' => $user->email, 'status' => 'inactive',
    ]);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['phone' => '11999990000'])->assertUnprocessable()->assertJsonValidationErrors('status');
    expect($user->refresh()->status->value)->toBe('active');
});

it('edits a user that shares an email with an unlinked employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    Employee::factory()->create(['user_id' => null, 'email' => $user->email]);
    $other = Employee::factory()->create(['user_id' => null]);

    $this->actingAs($admin)->putJson("/api/users/{$user->id}", ['email' => $user->email, 'status' => 'inactive'])->assertOk();
    expect($user->refresh()->status->value)->toBe('inactive');
    $this->putJson("/api/users/{$user->id}", ['email' => $other->email])
        ->assertUnprocessable()->assertJsonPath('errors.email.0', 'An employee with this email already exists.');
});

it('replaces the admin role when another administrator links an admin user as a nurse', function () {
    $admin = User::factory()->withRole('admin')->create();
    $otherAdmin = User::factory()->withRole('admin')->create(['facility_id' => $admin->facility_id]);
    $payload = [...linkEmployeePayload($otherAdmin->email), 'link_user_id' => $otherAdmin->id];

    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertCreated();
    expect($otherAdmin->refresh()->hasRole('admin'))->toBeFalse()
        ->and($otherAdmin->hasRole('nurse'))->toBeTrue();
});

it('requires a password when enabling access for an unlinked employee with a free email', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => null]);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['access_enabled' => true, 'role' => 'nurse'])
        ->assertUnprocessable()->assertJsonValidationErrors('password');
    expect($employee->refresh()->user_id)->toBeNull();

    $this->putJson("/api/employees/{$employee->id}", ['access_enabled' => true, 'role' => 'nurse', 'password' => 'passagem de turno no jardim'])->assertOk();
    expect($employee->refresh()->user_id)->not->toBeNull();
});

it('rejects a deleted user email on a linked employee and updates both records with a free email', function () {
    $admin = User::factory()->withRole('admin')->create();
    $linked = User::factory()->withRole('caregiver')->create();
    $deleted = User::factory()->withRole('caregiver')->create();
    $deleted->delete();
    $employee = Employee::factory()->create(['user_id' => $linked->id, 'email' => $linked->email, 'facility_id' => $linked->facility_id]);
    $originalEmail = $linked->email;

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['email' => $deleted->email])
        ->assertUnprocessable()->assertJsonValidationErrors('email');
    expect($employee->refresh()->email)->toBe($originalEmail)
        ->and($employee->user_id)->toBe($linked->id)
        ->and($linked->refresh()->email)->toBe($originalEmail);

    $this->putJson("/api/employees/{$employee->id}", ['email' => 'free.address@example.com'])->assertOk();
    expect($employee->refresh()->email)->toBe('free.address@example.com')
        ->and($linked->refresh()->email)->toBe('free.address@example.com');
});

it('returns the message of each case where the link is not possible', function () {
    $admin = User::factory()->withRole('admin')->create();
    $this->actingAs($admin)->postJson('/api/employees', linkEmployeePayload($admin->email))
        ->assertJsonPath('errors.email.0', 'You cannot link your own user. Ask another administrator.');

    $otherFacility = User::factory()->withRole('caregiver')->create();
    $this->postJson('/api/employees', linkEmployeePayload($otherFacility->email))
        ->assertJsonPath('errors.email.0', 'This email belongs to a user from another facility.');

    $linked = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    Employee::factory()->create(['user_id' => $linked->id]);
    $this->postJson('/api/employees', linkEmployeePayload($linked->email))
        ->assertJsonPath('errors.email.0', 'This email is already linked to another employee.');

    $deleted = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $deleted->delete();
    $this->postJson('/api/employees', linkEmployeePayload($deleted->email))
        ->assertJsonPath('errors.email.0', 'This email belongs to a deleted user.');
    expect(Employee::count())->toBe(1);
});

it('does not block a user email that belongs to a deleted employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['user_id' => null]);
    $employee->delete();

    $this->actingAs($admin)->postJson('/api/users', [
        'name' => 'Test', 'email' => $employee->email, 'password' => 'passagem de turno no jardim', 'role' => 'caregiver',
    ])->assertCreated();
});

it('forbids a nurse from requesting or confirming a link on update', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $nurse->facility_id]);
    $employee = Employee::factory()->create(['facility_id' => $nurse->facility_id, 'user_id' => null]);
    $originalEmail = $employee->email;

    $this->actingAs($nurse)->putJson("/api/employees/{$employee->id}", ['email' => $user->email])
        ->assertForbidden()->assertJsonMissingPath('user');
    $this->putJson("/api/employees/{$employee->id}", ['email' => $user->email, 'link_user_id' => $user->id, 'role' => 'nurse'])
        ->assertForbidden();
    expect($employee->refresh()->email)->toBe($originalEmail)
        ->and($employee->user_id)->toBeNull();
});

it('looks for candidates in the employee facility on a partial update by an admin of another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['user_id' => null]);
    $sameFacility = User::factory()->withRole('caregiver')->create(['facility_id' => $employee->facility_id]);
    $adminFacility = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    expect($admin->facility_id)->not->toBe($employee->facility_id);

    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['email' => $adminFacility->email])
        ->assertJsonPath('errors.email.0', 'This email belongs to a user from another facility.');
    $this->putJson("/api/employees/{$employee->id}", ['email' => $sameFacility->email])
        ->assertStatus(409)->assertJsonPath('user.id', $sameFacility->id);
    $this->putJson("/api/employees/{$employee->id}", ['email' => $sameFacility->email, 'link_user_id' => $sameFacility->id, 'role' => 'caregiver'])
        ->assertOk()->assertJsonPath('data.user_id', $sameFacility->id);
    expect($employee->refresh()->facility_id)->toBe($sameFacility->facility_id);
});
