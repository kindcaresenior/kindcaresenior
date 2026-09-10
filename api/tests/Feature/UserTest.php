<?php

use App\Models\Facility;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

function userPayload(): array
{
    return [
        'name' => 'Maria Souza',
        'email' => 'maria@saolucas.com.br',
        'password' => 'senha-segura-123',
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

    $response->assertStatus(201);
    expect($response->json('data.name'))->toBe('Maria Souza')
        ->and($response->json('data.roles'))->toContain('caregiver')
        ->and($response->json('data.facility_id'))->toBe($admin->facility_id)
        ->and(User::where('email', 'maria@saolucas.com.br')->first()->hasRole('caregiver'))->toBeTrue();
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

it('ignores facility_id sent by the client on create', function () {
    $admin = User::factory()->withRole('admin')->create();
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->postJson('/api/users', [
        ...userPayload(),
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertStatus(201);
    expect($response->json('data.facility_id'))->toBe($admin->facility_id)
        ->and($response->json('data.facility_id'))->not->toBe($otherFacility->id);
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

it('prevents admin of facility A from viewing or editing a user of facility B', function () {
    $facilityA = Facility::factory()->create();
    $facilityB = Facility::factory()->create();
    $adminA = User::factory()->withRole('admin')->create(['facility_id' => $facilityA->id]);
    $userB = User::factory()->withRole('caregiver')->create(['facility_id' => $facilityB->id]);

    $show = $this->actingAs($adminA)->getJson("/api/users/{$userB->id}");
    $show->assertStatus(403);

    $update = $this->actingAs($adminA)->putJson("/api/users/{$userB->id}", ['name' => 'Hacked']);
    $update->assertStatus(403);
    expect($userB->refresh()->name)->not->toBe('Hacked');

    $delete = $this->actingAs($adminA)->deleteJson("/api/users/{$userB->id}");
    $delete->assertStatus(403);
    expect(User::count())->toBe(2);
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

it('ignores facility_id changes sent by the client on update', function () {
    $admin = User::factory()->withRole('admin')->create();
    $target = User::factory()->withRole('caregiver')->create(['facility_id' => $admin->facility_id]);
    $otherFacility = Facility::factory()->create();

    $response = $this->actingAs($admin)->putJson("/api/users/{$target->id}", [
        'name' => 'Tentativa de Transferencia',
        'facility_id' => $otherFacility->id,
    ]);

    $response->assertStatus(200);
    expect($target->refresh()->facility_id)->toBe($admin->facility_id)
        ->and($target->facility_id)->not->toBe($otherFacility->id);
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
        'password' => 'senha-segura-123',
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
