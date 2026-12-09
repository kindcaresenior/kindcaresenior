<?php

use App\Models\Employee;
use App\Models\Facility;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function userPayload(): array
{
    return [
        'name' => 'Maria Souza',
        'email' => 'maria@saolucas.com.br',
        'password' => STRONG_PASSWORD,
        'role' => 'caregiver',
        'phone' => '(11) 98765-4321',
    ];
}

it('blocks users endpoints for guests', function () {
    $this->getJson('/api/users')->assertStatus(401);
    $this->postJson('/api/users', userPayload())->assertStatus(401);
});

it('allows admin to create a user with a role', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', userPayload());

    $response->assertStatus(201)->assertJsonMissingPath('data.pending_actions');
    $created = User::where('email', 'maria@saolucas.com.br')->sole();
    expect($response->json('data.name'))->toBe('Maria Souza')
        ->and($response->json('data.roles'))->toContain('caregiver')
        ->and($response->json('data.facility_id'))->toBe($admin->facility_id)
        ->and($created->hasRole('caregiver'))->toBeTrue()
        ->and($created->password_must_change)->toBeTrue()
        ->and($created->temporary_password_expires_at)->not->toBeNull();
});

it('creates a user in the production environment', function () {
    // The role is assigned right after the insert (UserService): the model must
    // not refuse the user in between, or every creation fails in production.
    $admin = User::factory()->withRole('admin')->create();
    app()->detectEnvironment(fn () => 'production');

    try {
        $response = $this->actingAs($admin)->postJson('/api/users', userPayload());
    } finally {
        // Back to testing before teardown (production asks to confirm DB commands).
        app()->detectEnvironment(fn () => 'testing');
    }

    $response->assertStatus(201);
    expect(User::where('email', 'maria@saolucas.com.br')->sole()->hasRole('caregiver'))->toBeTrue();
});

it('logs a warning for a user saved without any role', function () {
    Log::spy();

    $user = User::factory()->create();

    Log::shouldHaveReceived('warning')
        ->withArgs(fn (string $message) => str_contains($message, "User [{$user->id}]"))
        ->once();
});

it('does not warn when the role is assigned in the same transaction', function () {
    Log::spy();

    DB::transaction(fn () => User::factory()->create()->assignRole('caregiver'));

    Log::shouldNotHaveReceived('warning');
});

it('rejects user creation without a role', function () {
    $admin = User::factory()->withRole('admin')->create();
    $payload = userPayload();
    unset($payload['role']);

    $response = $this->actingAs($admin)->postJson('/api/users', $payload);

    $response->assertStatus(422);
    expect($response->json('errors.role'))->not->toBeNull();
});

it('rejects user creation with an invalid role', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'role' => 'superuser',
    ]);

    $response->assertStatus(422);
});

it('validates email uniqueness and minimum password length', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'email' => $admin->email,
    ])->assertStatus(422);

    $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'password' => 'curta',
    ])->assertStatus(422);
});

it('lets admin create a user in another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertStatus(201);
    expect($response->json('data.facility_id'))->toBe($otherFacility->id);
});

it('rejects an unknown facility_id on user create', function () {
    $admin = User::factory()->withRole('admin')->create();

    $this->actingAs($admin)->postJson('/api/users', [...userPayload(), 'facility_id' => 999999])
        ->assertStatus(422)
        ->assertJsonValidationErrors('facility_id');
});

it('lists only users of the admin own facility', function () {
    $facilityA = Facility::factory()->create();
    $facilityB = Facility::factory()->create();
    $admin = User::factory()->withRole('admin')->create(['facility_id' => $facilityA->id]);
    $userA = User::factory()->withRole('nurse')->create(['facility_id' => $facilityA->id]);
    User::factory()->withRole('nurse')->create(['facility_id' => $facilityB->id]);

    $response = $this->actingAs($admin)->getJson('/api/users');

    $response->assertStatus(200);
    $ids = collect($response->json('data'))->pluck('id');
    expect($ids)->toContain($admin->id)->toContain($userA->id)
        ->and($ids)->toHaveCount(2);
});

it('lets admin list users of another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $otherFacility = Facility::factory()->create();
    $other = User::factory()->withRole('nurse')->create(['facility_id' => $otherFacility->id]);

    $response = $this->actingAs($admin)->getJson("/api/users?facility_id={$otherFacility->id}");

    $response->assertStatus(200);
    expect(collect($response->json('data'))->pluck('id')->all())->toBe([$other->id]);
});

it('forbids non-admin roles from listing users', function (string $role) {
    $user = User::factory()->withRole($role)->create();

    $this->actingAs($user)->getJson('/api/users')->assertStatus(403);
})->with(['nurse', 'caregiver', 'familiar']);

it('lets non-admin roles view their own profile but not others', function (string $role) {
    $user = User::factory()->withRole($role)->create();
    $other = User::factory()->withRole('caregiver')->create();

    $own = $this->actingAs($user)->getJson("/api/users/{$user->id}");
    $own->assertStatus(200);
    expect($own->json('data.email'))->toBe($user->email);

    $this->actingAs($user)->getJson("/api/users/{$other->id}")->assertStatus(403);
})->with(['nurse', 'caregiver', 'familiar']);

it('lets admin of facility A view, edit and delete a user of facility B', function () {
    $facilityA = Facility::factory()->create();
    $facilityB = Facility::factory()->create();
    $adminA = User::factory()->withRole('admin')->create(['facility_id' => $facilityA->id]);
    $userB = User::factory()->withRole('caregiver')->create(['facility_id' => $facilityB->id]);

    $this->actingAs($adminA)->getJson("/api/users/{$userB->id}")->assertStatus(200);

    $this->actingAs($adminA)->putJson("/api/users/{$userB->id}", ['name' => 'Renamed'])->assertStatus(200);
    expect($userB->refresh()->name)->toBe('Renamed');

    $this->actingAs($adminA)->deleteJson("/api/users/{$userB->id}")->assertStatus(200);
    expect(User::count())->toBe(1);
});

it('allows admin to update name, status and role within own facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->putJson("/api/users/{$target->id}", [
        'name' => 'Nome Atualizado',
        'status' => 'inactive',
        'role' => 'nurse',
    ]);

    $response->assertStatus(200);
    expect($response->json('data.name'))->toBe('Nome Atualizado')
        ->and($response->json('data.status'))->toBe('inactive')
        ->and($response->json('data.roles'))->toContain('nurse')
        ->and($target->refresh()->hasRole('caregiver'))->toBeFalse()
        ->and($target->hasRole('nurse'))->toBeTrue();
});

it('lets admin move a user and the linked employee to another facility', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $employee = Employee::factory()->create(['facility_id' => $admin->facility_id, 'user_id' => $target->id]);
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->putJson("/api/users/{$target->id}", [
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertStatus(200);
    expect($target->refresh()->facility_id)->toBe($otherFacility->id)
        ->and($employee->refresh()->facility_id)->toBe($otherFacility->id);
});

it('forbids a non-admin from changing their own facility', function () {
    $nurse = User::factory()->withRole('nurse')->create();
    $otherFacility = Facility::factory()->create();

    $this->actingAs($nurse)->putJson("/api/users/{$nurse->id}", [
        'facility_id' => $otherFacility->id,
    ])->assertStatus(403);

    expect($nurse->refresh()->facility_id)->not->toBe($otherFacility->id);
});

it('never returns the password field in any response', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    $index = $this->actingAs($admin)->getJson('/api/users');
    foreach ($index->json('data') as $item) {
        expect($item)->not->toHaveKey('password');
    }

    $show = $this->actingAs($admin)->getJson("/api/users/{$target->id}");
    expect($show->json('data'))->not->toHaveKey('password')
        ->and($show->json('data'))->not->toHaveKey('remember_token');
});

it('soft deletes a user instead of hard deleting', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->deleteJson("/api/users/{$target->id}");

    $response->assertStatus(200);
    expect(User::all())->toHaveCount(1)
        ->and(User::find($target->id))->toBeNull()
        ->and(User::withTrashed()->find($target->id))->not->toBeNull()
        ->and(User::onlyTrashed()->pluck('id'))->toContain($target->id);
});

it('creates a user without photo_url and persists null', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', userPayload());

    $response->assertStatus(201);
    expect($response->json('data.photo_url'))->toBeNull();
    $created = User::where('email', 'maria@saolucas.com.br')->first();
    expect($created->photo_url)->toBeNull();
});

it('creates a user with a valid photo_url', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'photo_url' => 'usuario.jpg',
    ]);

    $response->assertStatus(201);
    expect($response->json('data.photo_url'))->toBe(asset('images/avatar/usuario.jpg'));
});

it('updates a user with a valid photo_url', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->putJson("/api/users/{$target->id}", [
        'photo_url' => 'atualizada.jpg',
    ]);

    $response->assertStatus(200);
    expect($target->refresh()->photo_url)->toBe('atualizada.jpg');
});

it('rejects an invalid photo_url on create (422)', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'photo_url' => str_repeat('a', 256),
    ]);

    $response->assertStatus(422);
});

it('rejects an invalid photo_url on update (422)', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);

    $response = $this->actingAs($admin)->putJson("/api/users/{$target->id}", [
        'photo_url' => str_repeat('a', 256),
    ]);

    $response->assertStatus(422);
});

it('returns photo_url in the resource even when null and never returns password', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->getJson('/api/users');

    foreach ($response->json('data') as $item) {
        expect($item)->toHaveKey('photo_url')
            ->and($item)->not->toHaveKey('password');
    }
});

it('returns phone in the resource and null when not provided', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->getJson('/api/users');

    foreach ($response->json('data') as $item) {
        expect($item)->toHaveKey('phone')
            ->and($item['phone'])->toBeNull();
    }
});

it('creates a user with a phone number', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', userPayload());

    $response->assertStatus(201);
    expect($response->json('data.phone'))->toBe('(11) 98765-4321');
    $created = User::where('email', 'maria@saolucas.com.br')->first();
    expect($created->phone)->toBe('(11) 98765-4321');
});

it('allows phone to be omitted on create', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        'name' => 'Maria',
        'email' => 'maria@test.com',
        'password' => STRONG_PASSWORD,
        'role' => 'nurse',
    ]);

    $response->assertStatus(201);
    $created = User::where('email', 'maria@test.com')->first();
    expect($created->phone)->toBeNull();
});

it('rejects phone that exceeds max length', function () {
    $admin = User::factory()->withRole('admin')->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'phone' => '123456789012345678901',  // 21 chars, exceeds max:20
    ]);

    $response->assertStatus(422);
    expect($response->json('errors.phone'))->not->toBeNull();
});
