<?php

use App\Enums\Status;
use App\Models\Employee;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\OnCallShift;
use App\Models\Resident;
use App\Models\StaffScheduleCycle;
use App\Models\StaffShift;
use App\Models\StorageLocation;
use App\Models\User;
use App\Models\Wing;
use App\Services\EmployeeService;
use App\Services\FacilityService;
use App\Services\ResidentService;
use App\Services\UserService;
use App\Services\WingService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function facilityPayload(): array
{
    return [
        'name' => 'Repouso São Lucas',
        'cnpj' => '12.345.678/0001-95',
        'address' => 'Rua das Flores, 123',
        'city' => 'São Paulo',
        'state' => 'SP',
        'phone' => '(11) 99999-9999',
        'email' => 'contato@saolucas.com.br',
    ];
}

it('blocks facilities endpoints for guests', function () {
    $this->getJson('/api/facilities')->assertStatus(401);
    $this->postJson('/api/facilities', facilityPayload())->assertStatus(401);
});

it('stores, returns and updates the facility zip code', function () {
    $admin = User::factory()->withRole('admin')->create();

    $id = $this->actingAs($admin)
        ->postJson('/api/facilities', [...facilityPayload(), 'zip' => '01310-100'])
        ->assertCreated()
        ->assertJsonPath('data.zip', '01310-100')
        ->json('data.id');

    $this->actingAs($admin)->putJson("/api/facilities/{$id}", ['zip' => '04538-133'])
        ->assertOk()
        ->assertJsonPath('data.zip', '04538-133');

    $this->actingAs($admin)->getJson("/api/facilities/{$id}")
        ->assertOk()
        ->assertJsonPath('data.zip', '04538-133');
});

it('rejects a zip code longer than nine characters', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)
        ->postJson('/api/facilities', [...facilityPayload(), 'zip' => '01310-1000'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('zip');
});

it('lists all facilities for admin', function () {
    Facility::factory()->count(3)->create();
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->getJson('/api/facilities');

    $response->assertStatus(200);
    expect($response->json('data'))->toHaveCount(4);
});

it('lists only own facility for non-admin roles', function (string $role) {
    Facility::factory()->count(2)->create();
    $facility = Facility::factory()->create();
    $user = User::factory()->withRole($role)->create(['facility_id' => $facility->id]);

    $response = $this->actingAs($user)->getJson('/api/facilities');

    $response->assertStatus(200);
    expect($response->json('data'))->toHaveCount(1)
        ->and($response->json('data.0.id'))->toBe($facility->id);
})->with(['nurse', 'caregiver', 'familiar']);

it('allows admin to create a facility', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/facilities', facilityPayload());

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Repouso São Lucas')
        ->and($response->json('data.in_use'))->toBeNull()
        ->and($response->json())->not->toHaveKey('data.status')
        ->and(Facility::where('name', 'Repouso São Lucas')->exists())->toBeTrue();
});

it('forbids non-admin roles from creating a facility', function (string $role) {
    $user = User::factory()->withRole($role)->create();
    expect(Facility::count())->toBe(1);

    $response = $this->actingAs($user)->postJson('/api/facilities', facilityPayload());

    $response->assertStatus(403);
    expect(Facility::count())->toBe(1);
})->with(['nurse', 'caregiver', 'familiar']);

it('validates facility payload', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/facilities', ['name' => ''])->assertStatus(422);
    $this->actingAs($admin)->postJson('/api/facilities', ['name' => 'X', 'state' => 'SPA'])->assertStatus(422);
});

it('allows admin to update a facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();

    $response = $this->actingAs($admin)->putJson("/api/facilities/{$facility->id}", [
        'name' => 'Novo Nome',
        'cnpj' => '11.222.333/0001-81',
    ]);

    // An open facility can be corrected, including its CNPJ.
    $response->assertStatus(200);
    expect($response->json('data.name'))->toBe('Novo Nome')
        ->and($facility->refresh()->cnpj)->toBe('11222333000181');
});

it('forbids non-admin roles from updating a facility', function (string $role) {
    $user = User::factory()->withRole($role)->create();
    $facility = Facility::factory()->create();

    $this->actingAs($user)
        ->putJson("/api/facilities/{$facility->id}", ['name' => 'Hacked'])
        ->assertStatus(403);

    expect($facility->refresh()->name)->not->toBe('Hacked');
})->with(['nurse', 'caregiver', 'familiar']);

it('allows non-admin roles to view their own facility but not others', function (string $role) {
    $ownFacility = Facility::factory()->create();
    $otherFacility = Facility::factory()->create();
    $user = User::factory()->withRole($role)->create(['facility_id' => $ownFacility->id]);

    $this->actingAs($user)->getJson("/api/facilities/{$ownFacility->id}")->assertStatus(200);
    $this->actingAs($user)->getJson("/api/facilities/{$otherFacility->id}")->assertStatus(403);
})->with(['nurse', 'caregiver', 'familiar']);

dataset('active links', [
    'active resident' => [Resident::class, 'active'],
    'resident on leave' => [Resident::class, 'leave'],
    'hospitalized resident' => [Resident::class, 'hospitalized'],
    'resident in pre-admission' => [Resident::class, 'pre_admission'],
    'active employee' => [Employee::class, 'active'],
    'active user' => [User::class, 'active'],
]);

dataset('past links', [
    'discharged resident' => [Resident::class, 'discharged'],
    'transferred resident' => [Resident::class, 'transferred'],
    'deceased resident' => [Resident::class, 'deceased'],
    'inactive employee' => [Employee::class, 'inactive'],
    'inactive user' => [User::class, 'inactive'],
]);

it('refuses to close a facility in use', function (string $model, string $status) {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $model::factory()->create(['facility_id' => $facility->id, 'status' => $status]);

    $this->actingAs($admin)->postJson("/api/facilities/{$facility->id}/close")
        ->assertStatus(409)
        ->assertExactJson([
            'code' => 'FACILITY_IN_USE',
            'message' => 'The facility has active residents, employees or users and cannot be closed.',
        ]);

    expect($facility->refresh()->closed_at)->toBeNull();
})->with('active links');

it('refuses to close the facility of the admin closing it', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson("/api/facilities/{$admin->facility_id}/close")->assertStatus(409);
    expect($admin->facility->refresh()->closed_at)->toBeNull();
});

it('closes a facility without active links, keeping its record and history', function (string $model, string $status) {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $record = $model::factory()->create(['facility_id' => $facility->id, 'status' => $status]);
    $medication = Medication::factory()->create(['facility_id' => $facility->id]);

    $this->actingAs($admin)->postJson("/api/facilities/{$facility->id}/close")
        ->assertOk()
        ->assertJsonPath('message', 'Facility closed.');

    // The record stays, and the history still reaches it through its relations.
    expect($facility->refresh()->closed_at)->not->toBeNull()
        ->and($record->refresh()->facility->is($facility))->toBeTrue()
        ->and($medication->refresh()->facility_id)->toBe($facility->id);

    // It leaves the operational list and is never opened, edited or reopened.
    expect($this->getJson('/api/facilities')->json('data.*.id'))->not->toContain($facility->id);
    $this->getJson("/api/facilities/{$facility->id}")->assertNotFound();
    $this->putJson("/api/facilities/{$facility->id}", ['name' => 'X', 'cnpj' => '11.222.333/0001-81'])->assertNotFound();
    $this->getJson("/api/facilities/{$facility->id}/closing-review")->assertNotFound();
    $this->postJson("/api/facilities/{$facility->id}/close")->assertNotFound();
    expect($facility->refresh()->name)->not->toBe('X');
})->with('past links');

it('lists what blocks the closing and what only warns', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    Resident::factory()->create(['facility_id' => $facility->id, 'status' => 'active']);
    Resident::factory()->create(['facility_id' => $facility->id, 'status' => 'discharged']);
    Employee::factory()->count(2)->create(['facility_id' => $facility->id, 'status' => 'active']);
    $former = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id, 'status' => 'inactive']);
    StaffShift::factory()->create(['facility_id' => $facility->id, 'user_id' => $former->id]);
    StaffScheduleCycle::factory()->create(['facility_id' => $facility->id, 'user_id' => $former->id]);
    OnCallShift::factory()->create(['facility_id' => $facility->id, 'starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHours(12)]);
    OnCallShift::factory()->create(['facility_id' => $facility->id, 'starts_at' => now()->subDays(2), 'ends_at' => now()->subDay()]);
    Medication::factory()->create(['facility_id' => $facility->id, 'stock_quantity' => 5]);
    Medication::factory()->create(['facility_id' => $facility->id, 'stock_quantity' => 0]);
    Wing::factory()->create(['facility_id' => $facility->id]);
    StorageLocation::factory()->create(['facility_id' => $facility->id]);

    $this->actingAs($admin)->getJson("/api/facilities/{$facility->id}/closing-review")
        ->assertOk()
        ->assertExactJson(['data' => [
            'active_links' => ['residents' => 1, 'employees' => 2, 'users' => 0],
            'warnings' => [
                'staff_shifts' => 1,
                'on_call_shifts' => 1,
                'schedule_cycles' => 1,
                'medications_in_stock' => 1,
                'wings' => 1,
                'storage_locations' => 1,
            ],
        ]]);
});

it('closes a facility that only has warnings, without moving or deleting them', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $former = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id, 'status' => 'inactive']);
    $shift = StaffShift::factory()->create(['facility_id' => $facility->id, 'user_id' => $former->id]);
    $wing = Wing::factory()->create(['facility_id' => $facility->id]);
    $medication = Medication::factory()->create(['facility_id' => $facility->id, 'stock_quantity' => 5]);

    $this->actingAs($admin)->postJson("/api/facilities/{$facility->id}/close")->assertOk();

    expect($shift->refresh()->facility_id)->toBe($facility->id)
        ->and($wing->refresh()->facility_id)->toBe($facility->id)
        ->and((float) $medication->refresh()->stock_quantity)->toBe(5.0);
});

it('forbids non-admin roles from closing or reviewing a facility', function (string $role) {
    $facility = Facility::factory()->create();
    $user = User::factory()->withRole($role)->create(['facility_id' => $facility->id]);
    $facility->users()->update(['status' => 'inactive']);

    $this->actingAs($user)->getJson("/api/facilities/{$facility->id}/closing-review")->assertStatus(403);
    $this->actingAs($user)->postJson("/api/facilities/{$facility->id}/close")->assertStatus(403);
    expect($facility->refresh()->closed_at)->toBeNull();
})->with(['nurse', 'caregiver', 'familiar']);

it('has no route to delete a facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();

    $this->actingAs($admin)->deleteJson("/api/facilities/{$facility->id}")->assertStatus(405);
    expect(Facility::find($facility->id))->not->toBeNull();
});

it('shows and filters the facilities in use by their active links', function () {
    $admin = User::factory()->withRole('admin')->create(['facility_id' => Facility::factory()->create(['name' => 'A used'])->id]);
    $free = Facility::factory()->create(['name' => 'B free']);
    Resident::factory()->create(['facility_id' => $free->id, 'status' => 'discharged']);
    Facility::factory()->closed()->create(['name' => 'C closed']);
    $used = Facility::factory()->create(['name' => 'D used']);
    Employee::factory()->create(['facility_id' => $used->id, 'status' => 'active']);

    $list = fn (string $query = '') => $this->actingAs($admin)->getJson('/api/facilities'.$query);

    expect($list()->assertOk()->json('data.*.name'))->toBe(['A used', 'B free', 'D used'])
        ->and($list()->json('data.*.in_use'))->toBe([true, false, true])
        ->and($list('?status=active')->json('data.*.name'))->toBe(['B free'])
        ->and($list('?status=in_use')->json('data.*.name'))->toBe(['A used', 'D used']);
    $list('?status=inactive')->assertUnprocessable()->assertJsonValidationErrors('status');
});

it('refuses to reactivate a person of a closed facility', function (string $model, string $endpoint) {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $record = $model === User::class
        ? User::factory()->withRole('caregiver')->create(['facility_id' => $facility->id, 'status' => 'inactive'])
        : Employee::factory()->create(['facility_id' => $facility->id, 'status' => 'inactive']);
    $this->actingAs($admin)->postJson("/api/facilities/{$facility->id}/close")->assertOk();

    $this->actingAs($admin)->putJson("/api/{$endpoint}/{$record->id}", ['status' => 'active'])
        ->assertStatus(422)
        ->assertJsonPath('errors.facility_id.0', 'The facility is closed. Choose another one.');
    expect($record->refresh()->status)->toBe(Status::Inactive);

    // Moving to an open facility brings the person back.
    $this->actingAs($admin)
        ->putJson("/api/{$endpoint}/{$record->id}", ['status' => 'active', 'facility_id' => $admin->facility_id])
        ->assertOk();
})->with([
    'user' => [User::class, 'users'],
    'employee' => [Employee::class, 'employees'],
]);

it('rejects a closed facility as the destination of a record', function (string $method, Closure $url) {
    $admin = User::factory()->withRole('admin')->create();
    $closed = Facility::factory()->closed()->create();

    $this->actingAs($admin)
        ->json($method, $url($admin), ['facility_id' => $closed->id])
        ->assertStatus(422)
        ->assertJsonValidationErrors('facility_id');

    expect(User::where('facility_id', $closed->id)->exists())->toBeFalse()
        ->and(Employee::where('facility_id', $closed->id)->exists())->toBeFalse()
        ->and(Wing::where('facility_id', $closed->id)->exists())->toBeFalse();
})->with([
    'new user' => ['POST', fn () => '/api/users'],
    'moved user' => ['PUT', fn ($admin) => '/api/users/'.User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id])->id],
    'inactive user' => ['PUT', fn ($admin) => '/api/users/'.User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id, 'status' => 'inactive'])->id],
    'new employee' => ['POST', fn () => '/api/employees'],
    'moved employee' => ['PUT', fn ($admin) => '/api/employees/'.Employee::factory()->create(['facility_id' => $admin->facility_id])->id],
    'new wing' => ['POST', fn () => '/api/wings'],
    'wing options' => ['GET', fn () => '/api/facilities/wing-options'],
]);

it('refuses the assignment when the facility is closed after the validation', function (Closure $assign) {
    $admin = User::factory()->withRole('admin')->create();
    $closed = Facility::factory()->create();
    $reactivated = Resident::factory()->create(['facility_id' => $closed->id, 'status' => 'discharged']);
    $closed->forceFill(['closed_at' => now()])->save();

    // The services receive data that was already validated.
    expect(fn () => $assign($admin, $closed->id, $reactivated))->toThrow(ValidationException::class, 'The facility is closed.');
    expect(User::where('facility_id', $closed->id)->exists())->toBeFalse()
        ->and(Employee::where('facility_id', $closed->id)->exists())->toBeFalse()
        ->and(Wing::where('facility_id', $closed->id)->exists())->toBeFalse()
        ->and(Resident::where('facility_id', $closed->id)->pluck('status')->map->value->all())->toBe(['discharged']);
})->with([
    'new user' => fn ($admin, $id) => app(UserService::class)->create($admin, [
        'name' => 'New', 'email' => 'new@example.com', 'password' => 'password123', 'role' => 'nurse', 'facility_id' => $id,
    ]),
    'moved user' => fn ($admin, $id) => app(UserService::class)->update(
        $admin, User::factory()->withRole('nurse')->create(['facility_id' => $admin->facility_id]), ['facility_id' => $id],
    ),
    'new employee' => fn ($admin, $id) => app(EmployeeService::class)->create($admin, [
        ...Employee::factory()->make()->only(['name', 'email', 'cpf']), 'status' => 'active', 'facility_id' => $id,
    ]),
    'moved employee' => fn ($admin, $id) => app(EmployeeService::class)->update(
        $admin, Employee::factory()->create(['facility_id' => $admin->facility_id]), ['facility_id' => $id],
    ),
    'new resident' => fn ($admin, $id) => app(ResidentService::class)->create(
        Resident::factory()->make(['facility_id' => $id])->getAttributes(),
    ),
    'reactivated resident' => fn ($admin, $id, $resident) => app(ResidentService::class)->update($resident, ['status' => 'active']),
    'new wing' => fn ($admin, $id) => app(WingService::class)->create(
        Wing::factory()->make(['facility_id' => $id])->getAttributes(),
    ),
]);

it('keeps the cnpj of a closed facility out of new records', function () {
    $admin = User::factory()->withRole('admin')->create();
    $closed = Facility::factory()->closed()->create(['cnpj' => '11222333000181']);

    $this->actingAs($admin)
        ->postJson('/api/facilities', ['name' => 'Reopened home', 'cnpj' => '11.222.333/0001-81'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('cnpj');
    $this->putJson("/api/facilities/{$admin->facility_id}", ['cnpj' => '11.222.333/0001-81'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('cnpj');

    expect($closed->refresh()->cnpj)->toBe('11222333000181');
});

it('closes an unused facility that only has wings', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    Wing::factory()->create(['facility_id' => $facility->id]);

    $this->actingAs($admin)->postJson("/api/facilities/{$facility->id}/close")->assertOk();

    expect($facility->refresh()->isClosed())->toBeTrue();
});

it('creates a facility with only a name and can edit it without the new fields', function () {
    $admin = User::factory()->withRole('admin')->create();

    $id = $this->actingAs($admin)->postJson('/api/facilities', ['name' => 'Legacy home'])
        ->assertCreated()
        ->assertJsonPath('data.unit_type', null)
        ->assertJsonPath('data.bed_capacity', null)
        ->json('data.id');

    $this->putJson("/api/facilities/{$id}", ['name' => 'Renamed home'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Renamed home')
        ->assertJsonPath('data.legal_name', null);
});

it('stores, updates and reads expanded facility details', function () {
    $admin = User::factory()->withRole('admin')->create();
    $details = [
        'unit_type' => 'headquarters',
        'legal_name' => 'Senior Care Ltda',
        'health_license' => 'ANVISA 123',
        'tax_registration' => 'REG 456',
        'address_complement' => 'Building B',
        'neighborhood' => 'Centro',
        'whatsapp' => '(11) 98765-4321',
        'technical_manager' => 'Clinical director',
        'bed_capacity' => 45,
    ];

    $id = $this->actingAs($admin)->postJson('/api/facilities', ['name' => 'Senior Care', ...$details])
        ->assertCreated()
        ->assertJsonFragment($details)
        ->json('data.id');

    $updated = [...$details, 'unit_type' => 'branch', 'bed_capacity' => 1000, 'address_complement' => null];

    $this->putJson("/api/facilities/{$id}", $updated)->assertOk()->assertJsonFragment($updated);
    $this->getJson("/api/facilities/{$id}")->assertOk()->assertJsonFragment($updated);
});

it('validates the unit type and bed capacity when saving', function (string $field, int|string $value) {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();

    $this->actingAs($admin)->postJson('/api/facilities', ['name' => 'Senior Care', $field => $value])
        ->assertUnprocessable()->assertJsonValidationErrors($field);
    $this->putJson("/api/facilities/{$facility->id}", [$field => $value])
        ->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([['unit_type', 'implementation'], ['bed_capacity', 0], ['bed_capacity', 1001]]);

it('lists only available wings and wings of the selected facility for admins', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $available = Wing::factory()->create(['facility_id' => null]);
    Wing::factory()->create(['facility_id' => null, 'status' => 'inactive']);
    $linked = Wing::factory()->create(['facility_id' => $facility->id]);
    Wing::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->getJson("/api/facilities/wing-options?facility_id={$facility->id}")
        ->assertOk()->assertJsonCount(2, 'data')->assertJsonFragment(['id' => $available->id])
        ->assertJsonFragment(['id' => $linked->id]);
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id]);
    $this->actingAs($nurse)->getJson('/api/facilities/wing-options')->assertForbidden();
});

it('rejects attaching an inactive wing and leaves the facility unchanged', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $wing = Wing::factory()->create(['facility_id' => null, 'status' => 'inactive']);

    $this->actingAs($admin)->putJson("/api/facilities/{$facility->id}", [
        'name' => 'Changed name',
        'attach_wing_ids' => [$wing->id],
    ])->assertUnprocessable()->assertJsonValidationErrors('attach_wing_ids');

    expect($facility->refresh()->name)->not->toBe('Changed name')
        ->and($wing->refresh()->facility_id)->toBeNull();
});

it('normalizes CNPJ on write and detects duplicates in legacy formats', function () {
    $admin = User::factory()->withRole('admin')->create();
    $numeric = Facility::factory()->create(['cnpj' => '12345678000195']);
    Facility::factory()->create(['cnpj' => '12.ABC.345/01DE-35']);

    $this->actingAs($admin)->postJson('/api/facilities', [
        'name' => 'Duplicate', 'cnpj' => '12.345.678/0001-95',
    ])->assertUnprocessable()->assertJsonValidationErrors('cnpj');

    $this->postJson('/api/facilities', [
        'name' => 'Spaced', 'cnpj' => ' 12.345.678 / 0001-95 ',
    ])->assertUnprocessable()->assertJsonValidationErrors('cnpj');

    $this->putJson("/api/facilities/{$numeric->id}", ['cnpj' => '12abc34501de35'])
        ->assertUnprocessable()->assertJsonValidationErrors('cnpj');

    $this->putJson("/api/facilities/{$numeric->id}", ['cnpj' => '12.345.678/0001-95'])
        ->assertOk()->assertJsonPath('data.cnpj', '12345678000195');

    $this->postJson('/api/facilities', ['name' => 'New facility', 'cnpj' => '13.abc.345/01de-06'])
        ->assertCreated()->assertJsonPath('data.cnpj', '13ABC34501DE06');
});

it('rejects an invalid CNPJ and accepts an empty one', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/facilities', [
        'name' => 'Invalid CNPJ', 'cnpj' => '12.345.678/0001-90',
    ])->assertUnprocessable()->assertJsonValidationErrors('cnpj');

    $this->postJson('/api/facilities', ['name' => 'No CNPJ', 'cnpj' => ''])
        ->assertCreated()->assertJsonPath('data.cnpj', null);
});

it('rejects a punctuation-only CNPJ without clearing the saved value', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create(['cnpj' => '12345678000195']);

    $this->actingAs($admin)->putJson("/api/facilities/{$facility->id}", ['cnpj' => '--'])
        ->assertUnprocessable()->assertJsonValidationErrors('cnpj');
    expect($facility->refresh()->cnpj)->toBe('12345678000195');

    $this->putJson("/api/facilities/{$facility->id}", ['cnpj' => ''])
        ->assertOk()->assertJsonPath('data.cnpj', null);
    $this->putJson("/api/facilities/{$facility->id}", ['cnpj' => '12.345.678/0001-95'])
        ->assertOk()->assertJsonPath('data.cnpj', '12345678000195');
    $this->putJson("/api/facilities/{$facility->id}", ['cnpj' => null])
        ->assertOk()->assertJsonPath('data.cnpj', null);
});

it('turns a unique index violation into a cnpj validation error', function () {
    $admin = User::factory()->withRole('admin')->create();
    $existing = Facility::factory()->create();
    $target = Facility::factory()->create();
    $service = app(FacilityService::class);

    try {
        $service->create(['name' => 'Race', 'cnpj' => $existing->cnpj]);
        $this->fail('Expected a duplicate CNPJ validation exception.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey('cnpj')
            ->and($exception->errors()['cnpj'][0])
            ->toBe(trans('validation.unique', ['attribute' => 'cnpj']));
    }

    try {
        $service->update($target, ['name' => 'Race on update', 'cnpj' => $existing->cnpj]);
        $this->fail('Expected a duplicate CNPJ validation exception.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey('cnpj');
    }

    expect(Facility::where('name', 'Race')->exists())->toBeFalse()
        ->and(Facility::where('name', 'Race on update')->exists())->toBeFalse();
});

it('links and unlinks wings in the same save as the facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $first = Wing::factory()->create(['facility_id' => null]);
    $second = Wing::factory()->create(['facility_id' => null]);

    $id = $this->actingAs($admin)->postJson('/api/facilities', [
        'name' => 'New facility', 'attach_wing_ids' => [$first->id],
    ])->assertCreated()->json('data.id');

    $this->putJson("/api/facilities/{$id}", [
        'attach_wing_ids' => [$second->id], 'detach_wing_ids' => [$first->id],
    ])->assertOk();
    expect($first->refresh()->facility_id)->toBeNull()
        ->and($second->refresh()->facility_id)->toBe($id);
});

it('rejects a wing from another facility and rolls back a save that unlinks an occupied wing', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $foreign = Wing::factory()->create(['facility_id' => $admin->facility_id]);
    $available = Wing::factory()->create(['facility_id' => null]);
    $occupied = Wing::factory()->create(['facility_id' => $facility->id]);
    Resident::factory()->create(['facility_id' => $facility->id, 'wing_id' => $occupied->id]);

    $this->actingAs($admin)->putJson("/api/facilities/{$facility->id}", ['attach_wing_ids' => [$foreign->id]])
        ->assertUnprocessable()->assertJsonValidationErrors('attach_wing_ids');
    $this->putJson("/api/facilities/{$facility->id}", [
        'name' => 'Changed name', 'attach_wing_ids' => [$available->id], 'detach_wing_ids' => [$occupied->id],
    ])->assertUnprocessable()->assertJsonValidationErrors('detach_wing_ids');

    expect($facility->fresh()->name)->toBe($facility->name)
        ->and($available->refresh()->facility_id)->toBeNull()
        ->and($occupied->refresh()->facility_id)->toBe($facility->id);
});

it('unlinks a wing whose only residents and employees do not count as use', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $wing = Wing::factory()->create(['facility_id' => $facility->id]);
    $discharged = Resident::factory()->create([
        'facility_id' => $facility->id, 'wing_id' => $wing->id, 'status' => 'discharged',
    ]);
    $deleted = Resident::factory()->create(['facility_id' => $facility->id, 'wing_id' => $wing->id]);
    $deleted->delete();
    $inactive = Employee::factory()->create([
        'facility_id' => $facility->id, 'wing_id' => $wing->id, 'status' => Status::Inactive,
    ]);
    $deletedEmployee = Employee::factory()->create(['facility_id' => $facility->id, 'wing_id' => $wing->id]);
    $deletedEmployee->delete();

    $this->actingAs($admin)->getJson("/api/facilities/wing-options?facility_id={$facility->id}")
        ->assertOk()
        ->assertJsonFragment(['id' => $wing->id, 'linked' => true, 'in_use' => false]);

    $this->putJson("/api/facilities/{$facility->id}", ['detach_wing_ids' => [$wing->id]])->assertOk();

    expect($wing->refresh()->facility_id)->toBeNull()
        ->and($discharged->refresh()->wing_id)->toBeNull()
        ->and(Resident::withTrashed()->find($deleted->id)->wing_id)->toBeNull()
        ->and($inactive->refresh()->wing_id)->toBeNull()
        ->and(Employee::withTrashed()->find($deletedEmployee->id)->wing_id)->toBeNull();
});

it('keeps a wing in use when an active resident or employee is assigned', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $residentWing = Wing::factory()->create(['facility_id' => $facility->id]);
    $employeeWing = Wing::factory()->create(['facility_id' => $facility->id]);
    $freeWing = Wing::factory()->create(['facility_id' => null]);
    $staleWing = Wing::factory()->create(['facility_id' => null]);
    Resident::factory()->create(['facility_id' => $facility->id, 'wing_id' => $residentWing->id]);
    Employee::factory()->create(['facility_id' => $facility->id, 'wing_id' => $employeeWing->id]);
    Resident::factory()->create(['facility_id' => $facility->id, 'wing_id' => $staleWing->id]);

    $this->actingAs($admin)->getJson("/api/facilities/wing-options?facility_id={$facility->id}")
        ->assertOk()
        ->assertJsonFragment(['id' => $residentWing->id, 'in_use' => true])
        ->assertJsonFragment(['id' => $employeeWing->id, 'in_use' => true])
        ->assertJsonFragment(['id' => $freeWing->id, 'in_use' => false])
        ->assertJsonFragment(['id' => $staleWing->id, 'in_use' => true]);

    $this->putJson("/api/facilities/{$facility->id}", ['detach_wing_ids' => [$residentWing->id]])
        ->assertUnprocessable()->assertJsonValidationErrors('detach_wing_ids');
    $this->putJson("/api/facilities/{$facility->id}", ['detach_wing_ids' => [$employeeWing->id]])
        ->assertUnprocessable()->assertJsonValidationErrors('detach_wing_ids');
    $this->putJson("/api/facilities/{$facility->id}", ['attach_wing_ids' => [$staleWing->id]])
        ->assertUnprocessable()->assertJsonValidationErrors('attach_wing_ids');

    expect($residentWing->refresh()->facility_id)->toBe($facility->id)
        ->and($employeeWing->refresh()->facility_id)->toBe($facility->id)
        ->and($staleWing->refresh()->facility_id)->toBeNull();
});

it('keeps the wing for residents on leave, hospitalized or in pre-admission', function (string $status) {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $wing = Wing::factory()->create(['facility_id' => $facility->id]);
    $resident = Resident::factory()->create([
        'facility_id' => $facility->id, 'wing_id' => $wing->id, 'status' => $status,
    ]);

    $this->actingAs($admin)->getJson("/api/facilities/wing-options?facility_id={$facility->id}")
        ->assertOk()
        ->assertJsonFragment(['id' => $wing->id, 'linked' => true, 'in_use' => true]);

    $this->putJson("/api/facilities/{$facility->id}", ['detach_wing_ids' => [$wing->id]])
        ->assertUnprocessable()->assertJsonValidationErrors('detach_wing_ids');

    expect($wing->refresh()->facility_id)->toBe($facility->id)
        ->and($resident->refresh()->wing_id)->toBe($wing->id);
})->with(['leave', 'hospitalized', 'pre_admission']);

it('clears the wing of transferred and deceased residents on detach', function (string $status) {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create();
    $wing = Wing::factory()->create(['facility_id' => $facility->id]);
    $resident = Resident::factory()->create([
        'facility_id' => $facility->id, 'wing_id' => $wing->id, 'status' => $status,
    ]);

    $this->actingAs($admin)->getJson("/api/facilities/wing-options?facility_id={$facility->id}")
        ->assertOk()
        ->assertJsonFragment(['id' => $wing->id, 'linked' => true, 'in_use' => false]);

    $this->putJson("/api/facilities/{$facility->id}", ['detach_wing_ids' => [$wing->id]])->assertOk();

    expect($wing->refresh()->facility_id)->toBeNull()
        ->and($resident->refresh()->wing_id)->toBeNull();
})->with(['transferred', 'deceased']);

it('clears stale references from another facility when linking an unassigned wing', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = Facility::factory()->create();
    $other = Facility::factory()->create();
    $wing = Wing::factory()->create(['facility_id' => null]);
    $excluded = Resident::factory()->create([
        'facility_id' => $other->id, 'wing_id' => $wing->id, 'status' => 'discharged',
    ]);
    $deleted = Resident::factory()->create(['facility_id' => $other->id, 'wing_id' => $wing->id]);
    $deleted->delete();
    $inactive = Employee::factory()->create([
        'facility_id' => $other->id, 'wing_id' => $wing->id, 'status' => Status::Inactive,
    ]);

    $this->actingAs($admin)->getJson("/api/facilities/wing-options?facility_id={$target->id}")
        ->assertOk()
        ->assertJsonFragment(['id' => $wing->id, 'linked' => false, 'in_use' => false]);

    $this->putJson("/api/facilities/{$target->id}", ['attach_wing_ids' => [$wing->id]])->assertOk();

    expect($wing->refresh()->facility_id)->toBe($target->id)
        ->and($excluded->refresh()->wing_id)->toBeNull()
        ->and(Resident::withTrashed()->find($deleted->id)->wing_id)->toBeNull()
        ->and($inactive->refresh()->wing_id)->toBeNull();
});

it('filters facilities by search, state and status', function () {
    $admin = User::factory()->withRole('admin')->create();
    // The factory facility gets random state/city: pin it so the filters only
    // match the fixtures below.
    $admin->facility->update(['name' => 'Unidade Base', 'city' => 'Brasília', 'state' => 'SP']);
    $sp = Facility::factory()->create(['name' => 'Casa Aurora', 'city' => 'Sorocaba', 'state' => 'SP']);
    Facility::factory()->create(['name' => 'Casa Bela Vista', 'city' => 'Niterói', 'state' => 'RJ']);
    $serena = Facility::factory()->create(['name' => 'Casa Serena', 'city' => 'Santos', 'state' => 'SP']);
    Employee::factory()->create(['facility_id' => $serena->id, 'status' => 'active']);

    $this->actingAs($admin)->getJson('/api/facilities?search=Aurora')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $sp->id);

    $this->actingAs($admin)->getJson('/api/facilities?state=RJ')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Casa Bela Vista');

    $this->actingAs($admin)->getJson('/api/facilities?state=SP&status=active')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Casa Aurora');
});

it('searches facilities by legal name, city and by the cnpj with and without mask', function () {
    $admin = User::factory()->withRole('admin')->create();
    // The factory facility gets a random city: pin it out of the way.
    $admin->facility->update(['name' => 'Unidade Base', 'city' => 'Brasília']);
    $byLegal = Facility::factory()->create(['name' => 'Casa Um', 'city' => 'Sorocaba', 'legal_name' => 'Instituto São Judas Tadeu']);
    $byCity = Facility::factory()->create(['name' => 'Casa Dois', 'city' => 'Campinas']);
    $byCnpj = Facility::factory()->create(['name' => 'Casa Três', 'city' => 'Santos', 'cnpj' => '12345678000195']);

    $this->actingAs($admin)->getJson('/api/facilities?search=Judas')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byLegal->id);

    $this->actingAs($admin)->getJson('/api/facilities?search=Campinas')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byCity->id);

    $this->actingAs($admin)->getJson('/api/facilities?search=12345678000195')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byCnpj->id);

    $this->actingAs($admin)->getJson('/api/facilities?search=12.345.678/0001-95')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byCnpj->id);
});

it('orders facilities with the same name by id so pages do not repeat or drop rows', function () {
    $admin = User::factory()->withRole('admin')->create();
    // Three facilities with the same name: only `name` would make the page
    // order unstable (rows repeating or vanishing between pages).
    $admin->facility->update(['name' => 'Casa Igual', 'city' => 'Brasília', 'state' => 'DF']);
    $first = Facility::factory()->create(['name' => 'Casa Igual', 'city' => 'Sorocaba', 'state' => 'SP']);
    $second = Facility::factory()->create(['name' => 'Casa Igual', 'city' => 'Campinas', 'state' => 'MG']);

    $page1 = $this->actingAs($admin)->getJson('/api/facilities?per_page=1&page=1');
    $page2 = $this->actingAs($admin)->getJson('/api/facilities?per_page=1&page=2');

    $page1->assertOk()->assertJsonCount(1, 'data');
    $page2->assertOk()->assertJsonCount(1, 'data');

    $firstId = $page1->json('data.0.id');
    $secondId = $page2->json('data.0.id');

    expect($firstId)->not->toBe($secondId)
        ->and($firstId)->toBeLessThan($secondId)
        ->and([$admin->facility->id, $first->id, $second->id])->toContain($firstId)
        ->and([$admin->facility->id, $first->id, $second->id])->toContain($secondId);
});

it('matches short numeric and alphanumeric cnpj fragments', function () {
    $admin = User::factory()->withRole('admin')->create();
    // Pin the factory facility out of the way (random name/city/cnpj).
    $admin->facility->update([
        'name' => 'Unidade Base',
        'city' => 'Brasília',
        'state' => 'DF',
        'cnpj' => '11111111111111',
    ]);
    // Legacy alphanumeric cnpj containing the letters "LAR".
    $alphanumeric = Facility::factory()->create([
        'name' => 'Casa Verde',
        'city' => 'Sorocaba',
        'state' => 'SP',
        'cnpj' => '99LAR000011199',
    ]);
    $byCnpj = Facility::factory()->create([
        'name' => 'Casa Azul',
        'city' => 'Campinas',
        'state' => 'MG',
        'cnpj' => '12345678000195',
    ]);

    // The normalized CNPJ may contain letters, and partial search has no minimum length.
    $this->actingAs($admin)->getJson('/api/facilities?search=Lar')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $alphanumeric->id);

    $this->actingAs($admin)->getJson('/api/facilities?search=12')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byCnpj->id);

    // Longer fragments still match, with and without mask.
    $this->actingAs($admin)->getJson('/api/facilities?search=345678')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byCnpj->id);

    $this->actingAs($admin)->getJson('/api/facilities?search=12.345.678')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $byCnpj->id);
});

it('finds a legacy cnpj saved with punctuation', function () {
    $admin = User::factory()->withRole('admin')->create();
    $legacy = Facility::factory()->create(['name' => 'Casa Legada', 'cnpj' => null]);
    // Older forms saved the mask; bypass the request normalization.
    DB::table('facilities')->where('id', $legacy->id)->update(['cnpj' => '98.765.432/0001-10']);

    foreach (['98765432000110', '98.765.432/0001-10', '765.432'] as $term) {
        $ids = collect($this->actingAs($admin)->getJson('/api/facilities?search='.urlencode($term))
            ->assertOk()->json('data'))->pluck('id');

        expect($ids)->toContain($legacy->id);
    }
});

it('ignores empty facility list filters', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->getJson('/api/facilities?search=&state=&status=')
        ->assertOk()->assertJsonCount(1, 'data');
});

it('rejects invalid facility list filters', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->getJson('/api/facilities?state=XX')->assertStatus(422);
    $this->actingAs($admin)->getJson('/api/facilities?status=archived')->assertStatus(422);
    $this->actingAs($admin)->getJson('/api/facilities?page=0')->assertStatus(422);
    $this->actingAs($admin)->getJson('/api/facilities?per_page=1000')->assertStatus(422);
});

it('paginates the facility list', function () {
    $admin = User::factory()->withRole('admin')->create();
    Facility::factory()->count(3)->create();

    $response = $this->actingAs($admin)->getJson('/api/facilities?per_page=2&page=2');

    $response->assertOk()->assertJsonCount(2, 'data');
    expect($response->json('meta.total'))->toBe(4)
        ->and($response->json('meta.last_page'))->toBe(2);
});

it('counts occupied beds by resident status and ignores soft deletes', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create(['bed_capacity' => 5]);
    foreach (['active', 'leave', 'hospitalized'] as $status) {
        Resident::factory()->create(['facility_id' => $facility->id, 'status' => $status]);
    }
    foreach (['pre_admission', 'discharged', 'transferred', 'deceased'] as $status) {
        Resident::factory()->create(['facility_id' => $facility->id, 'status' => $status]);
    }
    $deleted = Resident::factory()->create(['facility_id' => $facility->id, 'status' => 'active']);
    $deleted->delete();
    Employee::factory()->create(['facility_id' => $facility->id, 'status' => Status::Active]);
    Employee::factory()->inactive()->create(['facility_id' => $facility->id]);

    $response = $this->actingAs($admin)->getJson('/api/facilities?per_page=100')->assertOk();

    $row = collect($response->json('data'))->firstWhere('id', $facility->id);
    expect($row['occupied_beds'])->toBe(3)
        ->and($row['active_employees'])->toBe(1);
});

it('summarizes the facility network for admin', function () {
    $admin = User::factory()->withRole('admin')->create();
    $hq = Facility::factory()->create(['unit_type' => 'headquarters', 'bed_capacity' => 10]);
    Facility::factory()->create(['unit_type' => 'branch', 'bed_capacity' => 8]);
    Resident::factory()->create(['facility_id' => $hq->id, 'status' => 'active']);
    Resident::factory()->create(['facility_id' => $hq->id, 'status' => 'active']);
    Resident::factory()->create(['facility_id' => $hq->id, 'status' => 'discharged']);
    Employee::factory()->create(['facility_id' => $hq->id, 'status' => Status::Active]);
    Employee::factory()->create(['facility_id' => $hq->id, 'status' => Status::Inactive]);

    $response = $this->actingAs($admin)->getJson('/api/facilities/summary')->assertOk();

    $response->assertJsonPath('data.total', 3)
        ->assertJsonPath('data.in_use', 2)
        ->assertJsonPath('data.headquarters', 1)
        ->assertJsonPath('data.branches', 1)
        ->assertJsonPath('data.bed_capacity', 18)
        ->assertJsonPath('data.occupied_beds', 2)
        ->assertJsonPath('data.active_employees', 1)
        ->assertJsonPath('data.occupancy_rate', 0.111);
});

it('summarizes only facilities with a declared capacity', function () {
    $admin = User::factory()->withRole('admin')->create();
    $facility = Facility::factory()->create(['bed_capacity' => 4]);
    Resident::factory()->create(['facility_id' => $facility->id, 'status' => 'active']);
    Resident::factory()->create(['facility_id' => $facility->id, 'status' => 'active']);

    $response = $this->actingAs($admin)->getJson('/api/facilities/summary')->assertOk();

    // The base facility has no capacity: it counts in the totals but not in
    // the occupancy rate.
    expect($response->json('data.bed_capacity'))->toBe(4)
        ->and($response->json('data.occupied_beds'))->toBe(2)
        ->and($response->json('data.occupancy_rate'))->toBe(0.5);
});

it('returns a null occupancy rate when no facility declares a capacity', function () {
    $admin = User::factory()->withRole('admin')->create();
    Resident::factory()->create(['status' => 'active']);

    $response = $this->actingAs($admin)->getJson('/api/facilities/summary')->assertOk();

    expect($response->json('data.bed_capacity'))->toBe(0)
        ->and($response->json('data.occupancy_rate'))->toBeNull();
});

it('excludes closed facilities from the summary', function () {
    $admin = User::factory()->withRole('admin')->create();
    Facility::factory()->closed()->create(['unit_type' => 'branch', 'bed_capacity' => 30]);

    $response = $this->actingAs($admin)->getJson('/api/facilities/summary')->assertOk();

    expect($response->json('data.total'))->toBe(1)
        ->and($response->json('data.branches'))->toBe(0)
        ->and($response->json('data.bed_capacity'))->toBe(0);
});

it('forbids non-admin roles from the facility summary', function (string $role) {
    $user = User::factory()->withRole($role)->create();

    $this->actingAs($user)->getJson('/api/facilities/summary')->assertStatus(403);
})->with(['nurse', 'caregiver', 'familiar']);

it('blocks the facility summary for guests', function () {
    $this->getJson('/api/facilities/summary')->assertStatus(401);
});
