<?php

use App\Enums\Status;
use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\Facility;
use App\Models\User;
use App\Models\Wing;
use Database\Seeders\EmployeePositionSeeder;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->seed(EmployeePositionSeeder::class);
});

function posId(string $name = 'Cuidador'): ?int
{
    return EmployeePosition::where('name', $name)->value('id');
}

function employeePayload(): array
{
    return [
        'name' => 'Cuidador Beto Lima',
        'email' => 'beto.lima@kindcaresenior.com',
        'cpf' => '52998224725',
        'phone' => '(11) 98765-4321',
        'birth_date' => '1988-08-15',
        'position_id' => posId(),
        'status' => Status::Active->value,
        'registry' => 'CBO 5162-10',
    ];
}

it('blocks employees endpoints for guests', function () {
    $this->getJson('/api/employees')->assertStatus(401);
    $this->postJson('/api/employees', employeePayload())->assertStatus(401);
});

it('allows admin to create an employee without a linked user', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/employees', employeePayload());

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Cuidador Beto Lima')
        ->and($response->json('data.cpf'))->toBe('52998224725')
        ->and($response->json('data.status'))->toBe('active')
        ->and($response->json('data.user_id'))->toBeNull()
        ->and($response->json('data.access'))->toBeNull()
        ->and($response->json('data.position.name'))->toBe('Cuidador')
        ->and($response->json('data.facility_id'))->toBe($admin->facility_id);

    $response->assertJsonMissingPath('data.role');
    $response->assertJsonMissingPath('data.password');
});

it('allows admin to create an employee with an optional linked user', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'nurse',
        'password' => 'senha-segura-123',
    ]);

    $response->assertStatus(201);
    expect($response->json('data.user_id'))->not->toBeNull()
        ->and($response->json('data.access.role'))->toBe('nurse')
        ->and($response->json('data.access.email'))->toBe('beto.lima@kindcaresenior.com');

    $user = User::where('email', 'beto.lima@kindcaresenior.com')->first();
    expect($user)->not->toBeNull()
        ->and($user->hasRole('nurse'))->toBeTrue()
        ->and(Hash::check('senha-segura-123', $user->password))->toBeTrue()
        ->and($user->password_must_change)->toBeTrue()
        ->and($user->temporary_password_expires_at)->not->toBeNull();
});

it('does not create a user when access is not enabled', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/employees', employeePayload())->assertStatus(201);

    expect(User::where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(0);
});

it('rolls back the employee when the linked account creation fails', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'caregiver',
        'password' => str_repeat('a', 7),
    ])->assertStatus(422);

    expect(Employee::where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(0);
});

it('requires role and password when access is enabled', function () {
    $admin = User::factory()->withRole('admin')->create();

    $noRole = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'password' => 'senha-segura-123',
    ]);
    $noRole->assertStatus(422);
    expect($noRole->json('errors.role'))->not->toBeNull();

    $noPassword = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'nurse',
    ]);
    $noPassword->assertStatus(422);
    expect($noPassword->json('errors.password'))->not->toBeNull();
});

it('does not allow a nurse to create an employee', function () {
    $nurse = User::factory()->withRole('nurse')->create();

    $this->actingAs($nurse)->postJson('/api/employees', employeePayload())->assertForbidden();
});

it('allows a nurse to list and view employees from the same facility', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $employee = Employee::factory()->create(['facility_id' => $nurse->facility_id]);
    $this->actingAs($nurse)->getJson('/api/employees')->assertOk()->assertJsonFragment(['id' => $employee->id]);
    $this->getJson("/api/employees/{$employee->id}")->assertOk();
    $this->putJson("/api/employees/{$employee->id}", ['name' => 'Changed'])->assertForbidden();
});

it('supports the employee access roles and preserves the head nurse role', function () {
    $admin = User::factory()->withRole('admin')->create();
    $response = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(), 'access_enabled' => true, 'role' => 'head_nurse', 'password' => 'passagem de turno no jardim',
    ])->assertCreated()->assertJsonPath('data.access.role', 'head_nurse');
    $user = User::findOrFail($response->json('data.user_id'));
    expect($user->hasRole('head_nurse'))->toBeTrue()->and($user->hasRole('nurse'))->toBeTrue();
    $this->putJson('/api/employees/'.$response->json('data.id'), ['access_enabled' => true, 'role' => 'head_nurse'])->assertOk();
    expect($user->refresh()->hasRole('nurse'))->toBeTrue();
});

it('creates employees with the supported access role', function (string $role) {
    $admin = User::factory()->withRole('admin')->create();
    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(), 'access_enabled' => true, 'role' => $role, 'password' => 'passagem de turno no jardim',
    ])->assertCreated()->assertJsonPath('data.access.role', $role);
})->with(['nurse', 'head_nurse', 'caregiver', 'nutritionist', 'kitchen', 'doctor']);

it('updates the access role of an employee', function (string $role) {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create();
    $employee = Employee::factory()->create(['user_id' => $user->id, 'status' => 'active']);
    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", [
        'access_enabled' => true, 'role' => $role,
    ])->assertOk()->assertJsonPath('data.access.role', $role);
    expect($user->refresh()->hasRole($role))->toBeTrue();
    if ($role === 'head_nurse') {
        expect($user->hasRole('nurse'))->toBeTrue();
    }
})->with(['head_nurse', 'nutritionist', 'kitchen']);

it('allows a nutritionist created through an employee to sign in', function () {
    $admin = User::factory()->withRole('admin')->create();
    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(), 'access_enabled' => true, 'role' => 'nutritionist', 'password' => 'passagem de turno no jardim',
    ])->assertCreated();

    auth()->forgetGuards();
    auth()->shouldUse('web');
    $this->postJson('/api/login', ['email' => employeePayload()['email'], 'password' => 'passagem de turno no jardim'])
        ->assertOk()->assertJsonPath('user.roles.0', 'nutritionist');
});

it('rejects roles that cannot be assigned through employees', function (string $role) {
    $admin = User::factory()->withRole('admin')->create();
    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(), 'access_enabled' => true, 'role' => $role, 'password' => 'passagem de turno no jardim',
    ])->assertUnprocessable()->assertJsonValidationErrors('role');
})->with(['admin', 'familiar']);

it('preserves unsupported roles when an employee is edited without a role', function () {
    $admin = User::factory()->withRole('admin')->create();
    $linked = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['user_id' => $linked->id, 'status' => 'active']);
    $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", ['access_enabled' => true])->assertOk();
    expect($linked->refresh()->hasRole('admin'))->toBeTrue();
});

it('keeps a linked user without roles when an employee is edited without a role', function () {
    $admin = User::factory()->withRole('admin')->create();
    $linked = User::factory()->create();
    $employee = Employee::factory()->create(['user_id' => $linked->id, 'status' => 'active']);

    $this->actingAs($admin)->getJson("/api/employees/{$employee->id}")->assertOk()->assertJsonPath('data.access.role', null);
    $this->putJson("/api/employees/{$employee->id}", ['access_enabled' => true])->assertOk();
    expect($linked->refresh()->roles()->count())->toBe(0);
});

it('returns the head nurse as the main role regardless of assignment order', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('nurse')->create();
    $user->assignRole('head_nurse');
    $employee = Employee::factory()->create(['user_id' => $user->id]);
    $this->actingAs($admin)->getJson("/api/employees/{$employee->id}")->assertOk()->assertJsonPath('data.access.role', 'head_nurse');
    $this->putJson("/api/employees/{$employee->id}", ['access_enabled' => true, 'role' => 'head_nurse'])->assertOk();
    expect($user->refresh()->hasRole('nurse'))->toBeTrue()->and($user->hasRole('head_nurse'))->toBeTrue();
});

it('does not allow a caregiver to create an employee', function () {
    $caregiver = User::factory()->withRole('caregiver')->create();

    $this->actingAs($caregiver)->postJson('/api/employees', employeePayload())->assertStatus(403);
});

it('requires a valid cpf', function () {
    $admin = User::factory()->withRole('admin')->create();

    $missing = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'cpf' => null,
    ]);
    $missing->assertStatus(422);
    expect($missing->json('errors.cpf'))->not->toBeNull();

    $invalid = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'cpf' => '11111111111',
    ]);
    $invalid->assertStatus(422);
});

it('requires a birth date', function () {
    $admin = User::factory()->withRole('admin')->create();
    $payload = employeePayload();
    unset($payload['birth_date']);

    $this->actingAs($admin)->postJson('/api/employees', $payload)->assertStatus(422);
});

it('requires a valid position', function () {
    $admin = User::factory()->withRole('admin')->create();

    $missing = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'position_id' => null,
    ]);
    $missing->assertStatus(422);
    expect($missing->json('errors.position_id'))->not->toBeNull();

    $invalid = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'position_id' => 999999,
    ]);
    $invalid->assertStatus(422);
});

it('does not allow linking an inactive position to a new employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $inactive = EmployeePosition::create(['name' => 'Cobertura', 'status' => 'inactive']);

    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'position_id' => $inactive->id,
    ])->assertStatus(422);
});

it('rejects employee creation with an invalid status', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'status' => 'on_vacation',
    ])->assertStatus(422);
});

it('accepts an optional wing and validates an unknown one', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'wing_id' => 999999,
    ])->assertStatus(422);

    $withoutWing = $this->actingAs($admin)->postJson('/api/employees', employeePayload());
    $withoutWing->assertStatus(201);
    expect($withoutWing->json('data.wing'))->toBeNull();
});

it('exposes the linked wing in the employee resource', function () {
    $admin = User::factory()->withRole('admin')->create();
    $wing = Wing::factory()->create(['facility_id' => $admin->facility_id, 'name' => 'Ala A - Cuidados Especiais']);

    $response = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'wing_id' => $wing->id,
    ]);

    $response->assertStatus(201);
    expect($response->json('data.wing.id'))->toBe($wing->id)
        ->and($response->json('data.wing.name'))->toBe('Ala A - Cuidados Especiais');
});

it('does not allow linking an inactive wing to a new employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $inactive = Wing::factory()->inactive()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'wing_id' => $inactive->id,
    ])->assertStatus(422);
});

it('rejects employee creation with duplicate email', function () {
    $admin = User::factory()->withRole('admin')->create();
    Employee::factory()->create(['email' => 'dup@kindcare.com', 'position_id' => posId()]);

    $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'email' => 'dup@kindcare.com',
    ])->assertStatus(422);
});

it('rejects employee creation with duplicate cpf', function () {
    $admin = User::factory()->withRole('admin')->create();
    Employee::factory()->create(['cpf' => '52998224725', 'position_id' => posId()]);

    $this->actingAs($admin)->postJson('/api/employees', employeePayload())->assertStatus(422);
});

it('lets admin create an employee in another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'facility_id' => $otherFacility->id,
        'access_enabled' => true,
        'role' => 'caregiver',
        'password' => 'senha-segura-123',
    ]);

    $response->assertStatus(201);
    expect($response->json('data.facility_id'))->toBe($otherFacility->id)
        ->and(User::find($response->json('data.user_id'))->facility_id)->toBe($otherFacility->id);
});

it('rejects employee creation by a nurse for another facility', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($nurse)->postJson('/api/employees', [
        ...employeePayload(),
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertForbidden();
});

it('rejects an unknown facility_id', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/employees', [...employeePayload(), 'facility_id' => 999999])
        ->assertStatus(422)
        ->assertJsonValidationErrors('facility_id');
});

it('returns only employees from the same facility in the index', function () {
    $admin = User::factory()->withRole('admin')->create();
    Employee::factory()->create(['facility_id' => $admin->facility_id]);
    Employee::factory()->create(['facility_id' => $admin->facility_id]);

    $otherFacility = Facility::factory()->create();
    Employee::factory()->create(['facility_id' => $otherFacility->id]);
    Employee::factory()->create(['facility_id' => $otherFacility->id]);

    $response = $this->actingAs($admin)->getJson('/api/employees');

    $response->assertStatus(200);
    expect($response->json('data'))->toHaveLength(2);
});

it('lets admin list employees of another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    Employee::factory()->create(['facility_id' => $admin->facility_id]);
    $otherFacility = Facility::factory()->create();
    $other = Employee::factory()->create(['facility_id' => $otherFacility->id]);

    $response = $this->actingAs($admin)->getJson("/api/employees?facility_id={$otherFacility->id}");

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id')->all())->toBe([$other->id]);
});

it('ignores facility_id sent by a nurse on the index', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $own = Employee::factory()->create(['facility_id' => $nurse->facility_id]);
    $otherFacility = Facility::factory()->create();
    Employee::factory()->create(['facility_id' => $otherFacility->id]);

    $response = $this->actingAs($nurse)->getJson("/api/employees?facility_id={$otherFacility->id}");

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id')->all())->toBe([$own->id]);
});

it('allows admin to view and update an employee within own facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id]);

    $show = $this->actingAs($admin)->getJson("/api/employees/{$employee->id}");
    $show->assertStatus(200)->assertJsonPath('data.id', $employee->id);

    $update = $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", [
        'name' => 'Beto Atualizado',
        'registry' => 'CBO 9999-99',
        'status' => 'inactive',
    ]);

    $update->assertStatus(200);
    expect($update->json('data.name'))->toBe('Beto Atualizado')
        ->and($update->json('data.registry'))->toBe('CBO 9999-99')
        ->and($update->json('data.status'))->toBe('inactive');
});

it('updates the linked user password and role through the employee endpoint', function () {
    $admin = User::factory()->withRole('admin')->create();
    $response = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'nurse',
        'password' => 'senha-segura-123',
    ]);

    $employeeId = $response->json('data.id');

    $this->actingAs($admin)->putJson("/api/employees/{$employeeId}", [
        'access_enabled' => true,
        'role' => 'caregiver',
        'password' => 'nova-senha-456',
    ])->assertStatus(200);

    $user = User::where('email', 'beto.lima@kindcaresenior.com')->first();
    expect($user->refresh()->hasRole('caregiver'))->toBeTrue()
        ->and(Hash::check('nova-senha-456', $user->password))->toBeTrue()
        ->and($user->getRoleNames()->count())->toBe(1);
});

it('exposes the linked user status in the employee resource', function () {
    $admin = User::factory()->withRole('admin')->create();

    $created = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'caregiver',
        'password' => 'senha-segura-123',
    ])->assertStatus(201);

    expect($created->json('data.access.status'))->toBe('active');

    $disabled = $this->actingAs($admin)->putJson("/api/employees/{$created->json('data.id')}", [
        'access_enabled' => false,
    ])->assertStatus(200);

    expect($disabled->json('data.access.status'))->toBe('inactive');

    $reactivated = $this->actingAs($admin)->putJson("/api/employees/{$created->json('data.id')}", [
        'access_enabled' => true,
        'role' => 'caregiver',
    ])->assertStatus(200);

    expect($reactivated->json('data.access.status'))->toBe('active');
});

it('disables the linked user without unlinking or deleting it', function () {
    $admin = User::factory()->withRole('admin')->create();

    $created = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'nurse',
        'password' => 'senha-segura-123',
    ])->assertStatus(201);

    $employeeId = $created->json('data.id');
    $userId = $created->json('data.user_id');

    $response = $this->actingAs($admin)->putJson("/api/employees/{$employeeId}", [
        'access_enabled' => false,
    ])->assertStatus(200);

    expect(User::where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(1)
        ->and(User::withTrashed()->where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(1)
        ->and($response->json('data.user_id'))->toBe($userId)
        ->and($response->json('data.access.id'))->toBe($userId)
        ->and(User::find($userId)->status->value)->toBe('inactive')
        ->and(User::find($userId)->hasRole('nurse'))->toBeTrue();
});

it('reactivates the same user without creating a duplicate', function () {
    $admin = User::factory()->withRole('admin')->create();

    $created = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'nurse',
        'password' => 'senha-segura-123',
    ])->assertStatus(201);

    $employeeId = $created->json('data.id');
    $userId = $created->json('data.user_id');

    $this->actingAs($admin)->putJson("/api/employees/{$employeeId}", [
        'access_enabled' => false,
    ])->assertStatus(200);

    $response = $this->actingAs($admin)->putJson("/api/employees/{$employeeId}", [
        'access_enabled' => true,
        'role' => 'nurse',
    ])->assertStatus(200);

    expect($response->json('data.user_id'))->toBe($userId)
        ->and($response->json('data.access.status'))->toBe('active')
        ->and(User::where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(1)
        ->and(User::find($userId)->status->value)->toBe('active');
});

it('does not duplicate the user when the employee is updated repeatedly with access enabled', function () {
    $admin = User::factory()->withRole('admin')->create();

    $created = $this->actingAs($admin)->postJson('/api/employees', [
        ...employeePayload(),
        'access_enabled' => true,
        'role' => 'caregiver',
        'password' => 'senha-segura-123',
    ])->assertStatus(201);

    $employeeId = $created->json('data.id');

    for ($i = 0; $i < 3; $i++) {
        $this->actingAs($admin)->putJson("/api/employees/{$employeeId}", [
            'access_enabled' => true,
            'role' => 'caregiver',
        ])->assertStatus(200);
    }

    expect(User::where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(1);
});

it('links an existing user through the employee update without a password', function () {
    $admin = User::factory()->withRole('admin')->create();

    $created = $this->actingAs($admin)->postJson('/api/employees', employeePayload())->assertStatus(201);
    $employeeId = $created->json('data.id');

    $response = $this->actingAs($admin)->putJson("/api/employees/{$employeeId}", [
        'access_enabled' => true,
        'role' => 'nurse',
        'password' => 'primeiro-acesso-123',
    ])->assertStatus(200);

    expect($response->json('data.user_id'))->not->toBeNull()
        ->and(User::where('email', 'beto.lima@kindcaresenior.com')->count())->toBe(1)
        ->and(User::where('email', 'beto.lima@kindcaresenior.com')->first()->hasRole('nurse'))->toBeTrue();
});

it('lets admin move an employee and the linked user to another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $user = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $user->id]);
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->putJson("/api/employees/{$employee->id}", [
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertStatus(200);
    expect($response->json('data.facility_id'))->toBe($otherFacility->id)
        ->and($user->refresh()->facility_id)->toBe($otherFacility->id);
});

it('rejects employee updates by a nurse', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $employee = Employee::factory()->create(['facility_id' => $nurse->facility_id]);
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($nurse)->putJson("/api/employees/{$employee->id}", [
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertForbidden();
    expect($employee->refresh()->facility_id)->toBe($nurse->facility_id);
});

it('lets admin view, edit and delete an employee of another facility', function () {
    $facilityA = Facility::factory()->create();
    $facilityB = Facility::factory()->create();
    $adminA = User::factory()->withRole('admin')->create(['facility_id' => $facilityA->id]);
    $employeeB = Employee::factory()->create(['facility_id' => $facilityB->id]);

    $this->actingAs($adminA)->getJson("/api/employees/{$employeeB->id}")->assertStatus(200);

    $this->actingAs($adminA)->putJson("/api/employees/{$employeeB->id}", ['name' => 'Renamed'])->assertStatus(200);
    expect($employeeB->refresh()->name)->toBe('Renamed');

    $this->actingAs($adminA)->deleteJson("/api/employees/{$employeeB->id}")->assertStatus(200);
    expect(Employee::count())->toBe(0);
});

it('prevents a nurse of facility A from viewing or editing an employee of facility B', function () {
    $facilityA = Facility::factory()->create();
    $facilityB = Facility::factory()->create();
    $nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $facilityA->id]);
    $employeeB = Employee::factory()->create(['facility_id' => $facilityB->id]);

    $this->actingAs($nurseA)->getJson("/api/employees/{$employeeB->id}")->assertStatus(403);

    $this->actingAs($nurseA)->putJson("/api/employees/{$employeeB->id}", ['name' => 'Hacked'])->assertStatus(403);
    expect($employeeB->refresh()->name)->not->toBe('Hacked');
});

it('does not expose the password in the employee resource', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->getJson("/api/employees/{$employee->id}");

    $response->assertStatus(200);
    expect($response->json('data'))->not->toHaveKey('password');
});

it('soft deletes an employee', function () {
    $admin = User::factory()->withRole('admin')->create();
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->deleteJson("/api/employees/{$employee->id}");

    $response->assertStatus(200);
    expect(Employee::count())->toBe(0)
        ->and(Employee::withTrashed()->count())->toBe(1);
});
