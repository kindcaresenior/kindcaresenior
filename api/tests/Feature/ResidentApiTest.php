<?php

use App\Enums\ResidentStatus;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->nutritionistA = User::factory()->withRole('nutritionist')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);
});

it('admin of facility A lists residents of facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('nurse of facility A lists residents of facility A', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('caregiver of facility A lists residents of facility A', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('family member of facility A cannot list residents (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/residents');

    $response->assertStatus(403);
});

it('nutritionist of facility A lists residents of facility A', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents');

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('nutritionist of facility A cannot list residents of facility B', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents');

    $response->assertStatus(200)->assertDontSee($this->residentB->name);
});

it('admin of facility A cannot list residents of facility B', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertStatus(200)->assertDontSee($this->residentB->name);
});

it('admin of facility A creates a resident in facility A', function () {
    $payload = [
        'name' => 'João Silva',
        'birth_date' => '1980-05-15',
        'cpf' => '987.654.321-00',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['name' => 'João Silva', 'facility_id' => $this->facilityA->id]);
});

it('nurse of facility A creates a resident in facility A', function () {
    $payload = [
        'name' => 'Maria Costa',
        'birth_date' => '1985-08-20',
    ];

    $response = $this->actingAs($this->nurseA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('caregiver of facility A cannot create a resident (403)', function () {
    $payload = [
        'name' => 'Pedro Santos',
        'birth_date' => '1990-01-01',
    ];

    $response = $this->actingAs($this->caregiverA)->postJson('/api/residents', $payload);

    $response->assertStatus(403);
});

it('family member of facility A cannot create a resident (403)', function () {
    $payload = [
        'name' => 'João da Silva',
        'birth_date' => '1980-05-15',
    ];

    $response = $this->actingAs($this->familiar)->postJson('/api/residents', $payload);

    $response->assertStatus(403);
});

it('ignores a different facility_id in the payload', function () {
    $payload = [
        'name' => 'João Teste',
        'birth_date' => '1980-05-15',
        'facility_id' => $this->facilityB->id,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['facility_id' => $this->facilityA->id]);
});

it('missing required fields return 422', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/residents', []);

    $response->assertStatus(422);

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', ['name' => 'Teste']);

    $response->assertStatus(422);
});

it('admin of facility A views a resident of facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('nurse of facility A views a resident of facility A', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);
});

it('caregiver of facility A views a resident of facility A', function () {
    $response = $this->actingAs($this->caregiverA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);
});

it('family member cannot view a resident (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('nutritionist of facility A views a resident of facility A', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200)->assertJsonFragment(['name' => $this->residentA->name]);
});

it('nutritionist of facility A cannot view a resident of facility B (403)', function () {
    $response = $this->actingAs($this->nutritionistA)->getJson('/api/residents/'.$this->residentB->id);

    $response->assertStatus(403);
});

it('admin of facility A cannot view a resident of facility B (403)', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents/'.$this->residentB->id);

    $response->assertStatus(403);
});

it('admin of facility A updates a resident of facility A', function () {
    $payload = [
        'name' => 'João Silva Atualizado',
        'status' => 'discharged',
        'discharged_at' => now()->subMinute()->toIso8601String(),
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'João Silva Atualizado', 'status' => 'discharged']);
});

it('nurse of facility A updates a resident of facility A', function () {
    $payload = [
        'name' => 'Maria Costa Atualizada',
    ];

    $response = $this->actingAs($this->nurseA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'Maria Costa Atualizada']);
});

it('admin of facility A cannot update a resident of facility B (403)', function () {
    $payload = ['name' => 'Pedro Hackeado'];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentB->id, $payload);

    $response->assertStatus(403);
});

it('family member cannot update a resident (403)', function () {
    $payload = ['name' => 'João da Silva'];

    $response = $this->actingAs($this->familiar)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(403);
});

it('ignores facility_id in the update payload', function () {
    $payload = [
        'name' => 'Nome Atualizado',
        'facility_id' => $this->facilityB->id,
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)->assertJsonFragment(['facility_id' => $this->residentA->facility_id]);
});

it('updates a resident with a null cpf without a validation error', function () {
    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, [
        'name' => 'Sem CPF Atualizado',
        'cpf' => null,
    ]);

    $response->assertStatus(200)->assertJsonFragment(['name' => 'Sem CPF Atualizado', 'cpf' => null]);
});

it('creates a resident with a null cpf', function () {
    $response = $this->actingAs($this->adminA)->postJson('/api/residents', [
        'name' => 'Maria Sem Cpf',
        'birth_date' => '1990-01-01',
        'cpf' => null,
    ]);

    $response->assertStatus(201)->assertJsonFragment(['name' => 'Maria Sem Cpf', 'cpf' => null]);
});

it('admin of facility A soft deletes a resident of facility A', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents');

    $response->assertDontSee($this->residentA->name);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?withTrashed=true');

    $response->assertJsonFragment(['name' => $this->residentA->name]);
});

it('accepts textual and numeric forms of the withTrashed filter', function () {
    $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id)->assertStatus(200);

    foreach (['true', '1', 1, true] as $value) {
        $this->actingAs($this->adminA)
            ->getJson('/api/residents?withTrashed='.urlencode((string) $value))
            ->assertStatus(200)
            ->assertJsonFragment(['name' => $this->residentA->name]);
    }
});

it('excludes deleted residents when withTrashed is false', function () {
    $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentA->id)->assertStatus(200);

    foreach (['false', '0'] as $value) {
        $this->actingAs($this->adminA)
            ->getJson('/api/residents?withTrashed='.$value)
            ->assertStatus(200)
            ->assertJsonMissing(['name' => $this->residentA->name]);
    }
});

it('rejects an invalid withTrashed value (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/residents?withTrashed=maybe')
        ->assertStatus(422)
        ->assertJsonValidationErrors('withTrashed');
});

it('nurse cannot soft delete (403)', function () {
    $response = $this->actingAs($this->nurseA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('caregiver CANNOT soft delete (403)', function () {
    $response = $this->actingAs($this->caregiverA)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('family member CANNOT soft delete (403)', function () {
    $response = $this->actingAs($this->familiar)->deleteJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(403);
});

it('admin of facility A cannot edit a resident of facility B (403)', function () {
    $payload = ['name' => 'Hacked'];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentB->id, $payload);

    $response->assertStatus(403);
});

it('admin of facility A cannot delete a resident of facility B (403)', function () {
    $response = $this->actingAs($this->adminA)->deleteJson('/api/residents/'.$this->residentB->id);

    $response->assertStatus(403);
});

it('returns a null photo_url when the resident has no photo', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents/'.$this->residentA->id);

    $response->assertStatus(200)
        ->assertJsonPath('data.photo_url', null);
});

it('persists a valid photo_url when creating a resident', function () {
    $payload = [
        'name' => 'João Foto',
        'birth_date' => '1980-05-15',
        'photo_url' => 'residente.jpg',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201);
    expect(Resident::where('name', 'João Foto')->first()->photo_url)
        ->toBe('residente.jpg');
});

it('persists a valid photo_url when updating a resident', function () {
    $payload = [
        'photo_url' => 'atualizada.jpg',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200);
    expect($this->residentA->refresh()->photo_url)->toBe('atualizada.jpg');
});

it('rejects a photo_url exceeding the maximum length on creation (422)', function () {
    $payload = [
        'name' => 'João Sem URL',
        'birth_date' => '1980-05-15',
        'photo_url' => str_repeat('a', 256),
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(422);
});

it('rejects a photo_url exceeding the maximum length on update (422)', function () {
    $payload = [
        'photo_url' => str_repeat('a', 256),
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(422);
});

it('accepts all new status values on creation', function (string $status) {
    $this->travelTo(Carbon::parse('2026-11-25 15:00:00', 'UTC'));
    $payload = [
        'name' => 'Residente Status',
        'birth_date' => '1980-05-15',
        'status' => $status,
    ];
    if (in_array($status, ResidentStatus::exits(), true)) {
        $payload['discharged_at'] = '2026-11-25T14:00:00Z';
    }

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment(['status' => $status]);
})->with(['active', 'leave', 'hospitalized', 'pre_admission', 'discharged', 'transferred', 'deceased']);

it('accepts new status values on update', function (string $status) {
    $exit = in_array($status, ResidentStatus::exits(), true) ? ['discharged_at' => now()->subMinute()->toIso8601String()] : [];
    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, [
        'status' => $status,
        ...$exit,
    ]);

    $response->assertStatus(200)->assertJsonFragment(['status' => $status]);
})->with(['leave', 'hospitalized', 'pre_admission', 'transferred', 'deceased']);

it('rejects a status value outside the list (422)', function () {
    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, [
        'status' => 'voluntario',
    ]);

    $response->assertStatus(422);
});

it('persists room, emergency_contact_name and emergency_contact_phone on creation', function () {
    $payload = [
        'name' => 'Residente Completo',
        'birth_date' => '1980-05-15',
        'room' => '203',
        'emergency_contact_name' => 'Maria Faria',
        'emergency_contact_phone' => '(11) 98888-7777',
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)
        ->assertJsonFragment([
            'room' => '203',
            'emergency_contact_name' => 'Maria Faria',
            'emergency_contact_phone' => '(11) 98888-7777',
        ]);

    $saved = Resident::where('name', 'Residente Completo')->first();
    expect($saved->room)->toBe('203');
    expect($saved->emergency_contact_name)->toBe('Maria Faria');
    expect($saved->emergency_contact_phone)->toBe('(11) 98888-7777');
});

it('persists room, emergency_contact_name and emergency_contact_phone on update', function () {
    $payload = [
        'room' => '305',
        'emergency_contact_name' => 'João Emergência',
        'emergency_contact_phone' => '(21) 97777-6666',
    ];

    $response = $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, $payload);

    $response->assertStatus(200)
        ->assertJsonFragment([
            'room' => '305',
            'emergency_contact_name' => 'João Emergência',
            'emergency_contact_phone' => '(21) 97777-6666',
        ]);

    $this->residentA->refresh();
    expect($this->residentA->room)->toBe('305');
    expect($this->residentA->emergency_contact_name)->toBe('João Emergência');
    expect($this->residentA->emergency_contact_phone)->toBe('(21) 97777-6666');
});

it('accepts null room and emergency contacts on creation', function () {
    $payload = [
        'name' => 'Residente Sem Contato',
        'birth_date' => '1980-05-15',
        'room' => null,
        'emergency_contact_name' => null,
        'emergency_contact_phone' => null,
    ];

    $response = $this->actingAs($this->adminA)->postJson('/api/residents', $payload);

    $response->assertStatus(201)->assertJsonFragment([
        'room' => null,
        'emergency_contact_name' => null,
        'emergency_contact_phone' => null,
    ]);
});

it('filters residents by care_status in the index', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Em Observação',
        'care_status' => 'under_observation',
    ]);
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Cuidados Especiais',
        'care_status' => 'special_care',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?care_status=under_observation');

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Em Observação'])
        ->assertDontSee('Cuidados Especiais');
});

it('filters residents by birthday in the index (birthday=mm-dd)', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Aniversariante Hoje',
        'birth_date' => '1980-05-20',
    ]);
    Resident::factory()->create([
        'facility_id' => $this->facilityA->id,
        'name' => 'Nascido Outro Dia',
        'birth_date' => '1991-01-05',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?birthday=05-20');

    $response->assertStatus(200)
        ->assertJsonFragment(['name' => 'Aniversariante Hoje'])
        ->assertDontSee('Nascido Outro Dia');
});

it('enforces facility isolation when filtering by birthday', function () {
    Resident::factory()->create([
        'facility_id' => $this->facilityB->id,
        'name' => 'Aniversariante da Facility B',
        'birth_date' => '1975-05-20',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/residents?birthday=05-20');

    $response->assertStatus(200)->assertDontSee('Aniversariante da Facility B');
});

it('returns 422 for an invalid birthday format', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/residents?birthday=2025-05-20');

    $response->assertStatus(422);
});

it('paginates residents in a stable order within the authenticated facility', function () {
    $this->residentA->update(['admission_date' => '2026-01-01']);
    $residents = Resident::factory()->count(21)->create([
        'facility_id' => $this->facilityA->id,
        'admission_date' => '2026-01-01',
        'status' => 'active',
    ]);

    $first = $this->actingAs($this->adminA)->getJson('/api/residents?page=1')->assertOk();
    $second = $this->actingAs($this->adminA)->getJson('/api/residents?page=2')->assertOk();
    $first->assertJsonPath('meta.total', 22)->assertJsonPath('meta.last_page', 2);
    $firstIds = collect($first->json('data'))->pluck('id');
    $secondIds = collect($second->json('data'))->pluck('id');
    expect($firstIds)->toHaveCount(20)
        ->and($secondIds)->toHaveCount(2)
        ->and($firstIds->intersect($secondIds))->toBeEmpty()
        ->and($firstIds->first())->toBe($residents->last()->id)
        ->and($secondIds)->not->toContain($this->residentB->id);
});

it('filters birthday periods in the system timezone across the year boundary', function () {
    $this->travelTo(Carbon::parse('2026-12-29 02:00:00', 'UTC'));
    config(['app.on_call_timezone' => 'America/Sao_Paulo']);
    $this->residentA->update(['birth_date' => '1980-12-28']);
    $lastDay = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'birth_date' => '1980-01-03']);
    $outside = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'birth_date' => '1980-01-04']);
    $earlierMonth = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'birth_date' => '1980-12-01']);
    $this->residentB->update(['birth_date' => '1980-12-28']);

    $today = $this->actingAs($this->adminA)->getJson('/api/residents?birthday_period=today')->assertOk()->json('data');
    $week = $this->actingAs($this->adminA)->getJson('/api/residents?birthday_period=week')->assertOk()->json('data');
    $month = $this->actingAs($this->adminA)->getJson('/api/residents?birthday_period=month')->assertOk()->json('data');
    expect(collect($today)->pluck('id')->all())->toBe([$this->residentA->id]);
    expect(collect($week)->pluck('id'))->toContain($this->residentA->id, $lastDay->id)->not->toContain($outside->id, $this->residentB->id);
    expect(collect($month)->pluck('id'))->toContain($this->residentA->id, $earlierMonth->id)->not->toContain($lastDay->id, $this->residentB->id);
    $this->actingAs($this->adminA)->getJson('/api/residents?birthday_period=invalid')->assertUnprocessable();
});

it('includes February 29 only when it occurs in the selected calendar period', function () {
    config(['app.on_call_timezone' => 'UTC']);
    $this->residentA->update(['birth_date' => '1980-02-29']);

    $this->travelTo(Carbon::parse('2028-02-28 12:00:00', 'UTC'));
    $leapWeek = $this->actingAs($this->adminA)->getJson('/api/residents?birthday_period=week')->assertOk();
    expect(collect($leapWeek->json('data'))->pluck('id'))->toContain($this->residentA->id);

    $this->travelTo(Carbon::parse('2027-02-28 12:00:00', 'UTC'));
    $ordinaryWeek = $this->actingAs($this->adminA)->getJson('/api/residents?birthday_period=week')->assertOk();
    expect(collect($ordinaryWeek->json('data'))->pluck('id'))->not->toContain($this->residentA->id);
});

it('allows nurses and caregivers to list residents of every status within their facility', function (string $role) {
    $user = $role === 'nurse' ? $this->nurseA : $this->caregiverA;
    $local = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'status' => 'hospitalized']);
    $foreign = Resident::factory()->create(['facility_id' => $this->facilityB->id, 'status' => 'hospitalized']);

    $response = $this->actingAs($user)->getJson('/api/residents?status=hospitalized')->assertOk();
    expect(collect($response->json('data'))->pluck('id'))->toContain($local->id)->not->toContain($foreign->id);
    $this->actingAs($user)->getJson('/api/residents')->assertOk()->assertJsonFragment(['id' => $local->id]);
})->with(['nurse', 'caregiver']);

it('keeps the active-only list restriction for nutritionists', function () {
    $resident = Resident::factory()->create(['facility_id' => $this->facilityA->id, 'status' => 'hospitalized']);
    $this->actingAs($this->nutritionistA)->getJson('/api/residents?status=hospitalized')
        ->assertOk()->assertJsonMissing(['id' => $resident->id]);
});

it('derives the discharge date from the exit moment in the system time zone', function () {
    SystemSetting::updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    $this->travelTo(Carbon::parse('2026-11-26 12:00:00', 'UTC'));
    $this->residentA->update(['admission_date' => '2026-11-25', 'status' => 'active']);
    $url = '/api/residents/'.$this->residentA->id;

    // 23:30 in Sao Paulo is already the 26th in UTC: the day is the local one.
    $this->actingAs($this->nurseA)->putJson($url, ['status' => 'discharged', 'discharged_at' => '2026-11-25T23:30'])
        ->assertOk()
        ->assertJsonPath('data.discharged_at', '2026-11-25T23:30:00-03:00');
    $resident = $this->residentA->fresh();
    expect($resident->discharged_at->utc()->toDateTimeString())->toBe('2026-11-26 02:30:00')
        ->and($resident->discharge_date->toDateString())->toBe('2026-11-25');

    // Returning clears both.
    $this->putJson($url, ['status' => 'active'])->assertOk()->assertJsonPath('data.discharged_at', null);
    expect($this->residentA->fresh()->discharge_date)->toBeNull();
});

it('accepts an exit on the admission day and refuses one before it or in the future', function () {
    SystemSetting::updateOrCreate(['key' => 'default_timezone'], ['value' => 'UTC']);
    $this->travelTo(Carbon::parse('2026-11-25 18:00:00', 'UTC'));
    $this->residentA->update(['admission_date' => '2026-11-25', 'status' => 'active']);
    $url = '/api/residents/'.$this->residentA->id;
    $this->actingAs($this->nurseA);

    $this->putJson($url, ['status' => 'discharged', 'discharged_at' => '2026-11-24T23:59'])
        ->assertUnprocessable()->assertJsonValidationErrors('discharged_at');
    $this->putJson($url, ['status' => 'discharged', 'discharged_at' => '2026-11-25T19:00'])
        ->assertUnprocessable()->assertJsonValidationErrors('discharged_at');
    $this->putJson($url, ['status' => 'discharged', 'discharged_at' => '2026-11-25T14:00'])->assertOk();
    expect($this->residentA->fresh()->discharge_date->toDateString())->toBe('2026-11-25');

    // An admission moved after the discharge is refused on the admission date.
    $this->putJson($url, ['admission_date' => '2026-11-26'])
        ->assertUnprocessable()->assertJsonValidationErrors('admission_date');
});

it('requires the exit moment to leave, refuses it otherwise and no longer takes a discharge date', function () {
    $url = '/api/residents/'.$this->residentA->id;
    $this->actingAs($this->nurseA);

    $this->putJson($url, ['status' => 'deceased'])
        ->assertUnprocessable()->assertJsonValidationErrors('discharged_at');
    $this->putJson($url, ['status' => 'leave', 'discharged_at' => now()->subHour()->toIso8601String()])
        ->assertUnprocessable()->assertJsonValidationErrors('discharged_at');
    $this->putJson($url, ['status' => 'discharged', 'discharged_at' => now()->subHour()->toIso8601String(), 'discharge_date' => now()->toDateString()])
        ->assertUnprocessable()->assertJsonValidationErrors('discharge_date');
    $this->postJson('/api/residents', ['name' => 'New', 'birth_date' => '1950-01-01', 'discharge_date' => now()->toDateString()])
        ->assertUnprocessable()->assertJsonValidationErrors('discharge_date');
    expect($this->residentA->fresh()->status)->toBe(ResidentStatus::Active);
});

it('clears a legacy discharge date of a resident still in the facility on save', function () {
    $this->residentA->update(['admission_date' => '2023-07-16', 'discharge_date' => '2013-09-05', 'status' => 'active']);

    $this->actingAs($this->adminA)->putJson('/api/residents/'.$this->residentA->id, ['room' => '120'])
        ->assertOk()->assertJsonPath('data.discharge_date', null);
});

it('admits on today of the system time zone by default and accepts an exit later that day', function () {
    SystemSetting::updateOrCreate(['key' => 'default_timezone'], ['value' => 'America/Sao_Paulo']);
    // 22:07 in Sao Paulo, already the next day in UTC.
    $this->travelTo(Carbon::parse('2026-12-06 01:07:00', 'UTC'));

    $created = $this->actingAs($this->nurseA)->postJson('/api/residents', ['name' => 'Same day', 'birth_date' => '1940-01-01'])->assertCreated();
    expect(Resident::find($created->json('data.id'))->admission_date->toDateString())->toBe('2026-12-05');

    $this->putJson('/api/residents/'.$created->json('data.id'), ['status' => 'discharged', 'discharged_at' => '2026-12-05T22:00'])->assertOk();
});
