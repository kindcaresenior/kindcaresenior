<?php

use App\Enums\EmergencyContactType;
use App\Enums\UserRole;
use App\Models\EmergencyContact;
use App\Models\Facility;
use App\Models\OnCallShift;
use App\Models\Resident;
use App\Models\StaffShift;
use App\Models\User;
use App\Services\EmergencyContactService;
use App\Services\StaffCoverageService;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

afterEach(function () {
    Carbon::setTestNow();
});

function emergencyUser(string $role, ?int $facilityId = null): User
{
    $user = User::factory()->create($facilityId ? ['facility_id' => $facilityId] : []);
    $user->assignRole(UserRole::rolesToAssign($role));

    return $user;
}

function contactPayload(array $overrides = []): array
{
    return [
        'type' => 'ambulance',
        'name' => 'VidaCare Ambulance',
        'phone' => '192',
        'sos_priority' => 1,
        ...$overrides,
    ];
}

function doctorPayload(array $overrides = []): array
{
    return contactPayload([
        'type' => 'on_call_doctor',
        'name' => 'Dr. Camila Rezende',
        'crm' => '142.890/SP',
        'medical_specialty' => 'Geriatrics',
        'phone' => '(11) 98765-4321',
        ...$overrides,
    ]);
}

// ---------------------------------------------------------------------------
// Authentication and roles
// ---------------------------------------------------------------------------

it('blocks emergency contact endpoints for guests', function () {
    $this->getJson('/api/emergency-contacts')->assertStatus(401);
    $this->postJson('/api/emergency-contacts', [])->assertStatus(401);
});

it('returns only resident contact details from the SOS viewer facility', function () {
    $doctor = emergencyUser('doctor');
    $resident = Resident::factory()->create([
        'facility_id' => $doctor->facility_id,
        'room' => '12',
        'birth_date' => now()->subYears(82)->subDay(),
        'emergency_contact_name' => 'Marina',
        'emergency_contact_phone' => '11987654321',
    ]);
    Resident::factory()->create([
        'facility_id' => Facility::factory()->create()->id,
        'emergency_contact_name' => 'Other facility contact',
        'emergency_contact_phone' => '11912345678',
    ]);

    $this->actingAs($doctor)->getJson('/api/emergency-contacts/resident-contacts')
        ->assertOk()
        ->assertExactJson(['data' => [[
            'id' => $resident->id,
            'name' => $resident->name,
            'room' => '12',
            'age' => 82,
            'emergency_contact_name' => 'Marina',
            'emergency_contact_phone' => '11987654321',
        ]]]);

    $this->actingAs(emergencyUser('kitchen', $doctor->facility_id))
        ->getJson('/api/emergency-contacts/resident-contacts')->assertForbidden();
});

it('lists only active residents in the SOS resident contacts', function (string $status) {
    $nurse = emergencyUser('nurse');
    $active = Resident::factory()->create([
        'facility_id' => $nurse->facility_id,
        'emergency_contact_name' => 'Marina',
        'emergency_contact_phone' => '11987654321',
    ]);
    Resident::factory()->create([
        'facility_id' => $nurse->facility_id,
        'status' => $status,
        'emergency_contact_name' => 'Joana',
        'emergency_contact_phone' => '11912345678',
    ]);

    $this->actingAs($nurse)->getJson('/api/emergency-contacts/resident-contacts')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $active->id);
})->with(['leave', 'hospitalized', 'pre_admission', 'discharged', 'transferred', 'deceased']);

it('returns no resident contacts to a user without a facility', function () {
    $admin = emergencyUser('admin');
    Resident::factory()->create(['facility_id' => $admin->facility_id]);
    $admin->update(['facility_id' => null]);

    $this->actingAs($admin)->getJson('/api/emergency-contacts/resident-contacts')
        ->assertOk()
        ->assertExactJson(['data' => []]);
});

it('searches resident contacts by name within the viewer facility', function () {
    $nurse = emergencyUser('nurse');
    $contact = ['emergency_contact_name' => 'Marina', 'emergency_contact_phone' => '11987654321'];
    $match = Resident::factory()->create([...$contact, 'facility_id' => $nurse->facility_id, 'name' => 'Maria Silva']);
    Resident::factory()->create([...$contact, 'facility_id' => $nurse->facility_id, 'name' => 'Rita Souza']);
    Resident::factory()->create([...$contact, 'facility_id' => Facility::factory()->create()->id, 'name' => 'Maria Lima']);

    $this->actingAs($nurse)->getJson('/api/emergency-contacts/resident-contacts?search=mari')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $match->id);
});

it('returns at most twenty resident contacts', function () {
    $nurse = emergencyUser('nurse');
    Resident::factory()->count(21)->create([
        'facility_id' => $nurse->facility_id,
        'name' => 'Maria Silva',
        'emergency_contact_name' => 'Marina',
        'emergency_contact_phone' => '11987654321',
    ]);

    $this->actingAs($nurse)->getJson('/api/emergency-contacts/resident-contacts?search=maria')
        ->assertOk()
        ->assertJsonCount(20, 'data');
});

it('requires three characters to search resident contacts', function () {
    $this->actingAs(emergencyUser('nurse'))
        ->getJson('/api/emergency-contacts/resident-contacts?search=ma')
        ->assertUnprocessable()
        ->assertJsonValidationErrors('search');
});

it('finds a resident whose only contact is a linked provider', function () {
    $nurse = emergencyUser('nurse');
    $withoutRecordContact = [
        'facility_id' => $nurse->facility_id,
        'emergency_contact_name' => null,
        'emergency_contact_phone' => null,
    ];
    $linked = Resident::factory()->create($withoutRecordContact);
    Resident::factory()->create($withoutRecordContact);
    EmergencyContact::factory()->create([
        'facility_id' => $nurse->facility_id,
        'type' => EmergencyContactType::Hospital->value,
        'resident_id' => $linked->id,
    ]);

    $this->actingAs($nurse)->getJson('/api/emergency-contacts/resident-contacts')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $linked->id);
});

it('applies the read access of each role', function (string $role, int $status) {
    $user = emergencyUser($role);
    $contact = EmergencyContact::factory()->create(['facility_id' => $user->facility_id]);

    $this->actingAs($user)->getJson('/api/emergency-contacts')->assertStatus($status);
    $this->actingAs($user)->getJson("/api/emergency-contacts/{$contact->id}")->assertStatus($status);
})->with([
    ['admin', 200],
    ['head_nurse', 200],
    ['nurse', 200],
    ['caregiver', 200],
    ['doctor', 200],
    ['nutritionist', 403],
    ['kitchen', 403],
    ['familiar', 403],
]);

it('applies the write access of each role', function (string $role, bool $allowed) {
    $user = emergencyUser($role);
    $contact = EmergencyContact::factory()->create([
        'facility_id' => $user->facility_id,
        'sos_priority' => 3,
    ]);

    $this->actingAs($user)->postJson('/api/emergency-contacts', contactPayload())
        ->assertStatus($allowed ? 201 : 403);
    $this->actingAs($user)->patchJson("/api/emergency-contacts/{$contact->id}", ['name' => 'Updated'])
        ->assertStatus($allowed ? 200 : 403);
    $this->actingAs($user)->deleteJson("/api/emergency-contacts/{$contact->id}")
        ->assertStatus($allowed ? 200 : 403);
})->with([
    ['admin', true],
    ['head_nurse', true],
    ['nurse', false],
    ['caregiver', false],
    ['doctor', false],
    ['nutritionist', false],
    ['kitchen', false],
    ['familiar', false],
]);

// ---------------------------------------------------------------------------
// CRUD and filters
// ---------------------------------------------------------------------------

it('creates a contact in the facility of the user, ignoring the payload facility', function () {
    $admin = emergencyUser('admin');
    $other = Facility::factory()->create();

    $response = $this->actingAs($admin)->postJson('/api/emergency-contacts', doctorPayload([
        'facility_id' => $other->id,
        'email' => 'doctor@example.com',
        'response_time_notes' => '15 to 20 minutes',
        'contract_notes' => 'Contract 9942-KC',
        'operational_notes' => 'Use the side gate',
    ]));

    $response->assertCreated()
        ->assertJsonPath('data.facility_id', $admin->facility_id)
        ->assertJsonPath('data.type', 'on_call_doctor')
        ->assertJsonPath('data.sos_priority', 1)
        ->assertJsonPath('data.operational_notes', 'Use the side gate')
        ->assertJsonMissingPath('data.deleted_at');
});

it('updates only the fields sent and soft deletes', function () {
    $admin = emergencyUser('admin');
    $contact = EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->patchJson("/api/emergency-contacts/{$contact->id}", ['name' => 'New name'])
        ->assertOk()
        ->assertJsonPath('data.name', 'New name')
        ->assertJsonPath('data.crm', '142.890/SP');

    $this->actingAs($admin)->deleteJson("/api/emergency-contacts/{$contact->id}")
        ->assertOk()
        ->assertJsonPath('message', 'Emergency contact deleted.');

    $this->assertSoftDeleted($contact);
    $this->actingAs($admin)->getJson("/api/emergency-contacts/{$contact->id}")->assertNotFound();
});

it('lists by priority and name, with filters', function () {
    $nurse = emergencyUser('nurse');
    $facilityId = $nurse->facility_id;
    $resident = Resident::factory()->create(['facility_id' => $facilityId]);

    EmergencyContact::factory()->create(['facility_id' => $facilityId, 'name' => 'Third', 'sos_priority' => 3]);
    EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $facilityId, 'name' => 'Beta', 'sos_priority' => 1]);
    EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $facilityId, 'name' => 'Alpha', 'sos_priority' => 1]);
    EmergencyContact::factory()->create([
        'facility_id' => $facilityId,
        'type' => EmergencyContactType::Family,
        'name' => 'Daughter',
        'sos_priority' => 2,
        'resident_id' => $resident->id,
    ]);

    $names = fn (string $query = '') => collect(
        $this->actingAs($nurse)->getJson("/api/emergency-contacts{$query}")->assertOk()->json('data')
    )->pluck('name')->all();

    expect($names())->toBe(['Alpha', 'Beta', 'Daughter', 'Third'])
        ->and($names('?type=on_call_doctor'))->toBe(['Alpha', 'Beta'])
        ->and($names("?resident_id={$resident->id}"))->toBe(['Daughter'])
        ->and($names('?general_only=1'))->toBe(['Alpha', 'Beta', 'Third']);
});

// ---------------------------------------------------------------------------
// Facility isolation
// ---------------------------------------------------------------------------

it('never exposes or changes contacts of another facility', function (string $role) {
    $user = emergencyUser($role);
    $foreign = EmergencyContact::factory()->create();

    expect($this->actingAs($user)->getJson('/api/emergency-contacts')->assertOk()->json('data'))->toBe([]);

    $this->actingAs($user)->getJson("/api/emergency-contacts/{$foreign->id}")
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($user)->patchJson("/api/emergency-contacts/{$foreign->id}", ['name' => 'Hacked'])
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
    $this->actingAs($user)->deleteJson("/api/emergency-contacts/{$foreign->id}")
        ->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');

    expect($foreign->refresh()->name)->not->toBe('Hacked')
        ->and($foreign->trashed())->toBeFalse();
})->with(['admin', 'head_nurse']);

it('rejects a resident of another facility', function () {
    $admin = emergencyUser('admin');
    $foreignFacility = Facility::factory()->create();
    $foreign = Resident::factory()->create(['facility_id' => $foreignFacility->id]);

    $this->actingAs($admin)
        ->postJson('/api/emergency-contacts', contactPayload(['resident_id' => $foreign->id]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('resident_id');
});

// ---------------------------------------------------------------------------
// Phones, CRM and resident link
// ---------------------------------------------------------------------------

it('stores phones as digits only', function (string $input, string $stored) {
    $admin = emergencyUser('admin');

    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload(['phone' => $input]))
        ->assertCreated()
        ->assertJsonPath('data.phone', $stored);
})->with([
    ['(11) 98765-4321', '11987654321'],
    ['0800 123 4567', '08001234567'],
    ['192', '192'],
]);

it('rejects invalid phone numbers', function (array $fields, string $error) {
    $admin = emergencyUser('admin');

    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload($fields))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($error);
})->with([
    'phone too short' => [['phone' => '12'], 'phone'],
    'phone without digits' => [['phone' => 'none'], 'phone'],
    'whatsapp too short' => [['whatsapp' => '98765'], 'whatsapp'],
]);

it('copies the phone to whatsapp and follows later phone changes', function () {
    $admin = emergencyUser('admin');

    $id = $this->actingAs($admin)
        ->postJson('/api/emergency-contacts', doctorPayload([
            'same_as_phone' => true,
            'whatsapp' => '11900000000',
        ]))
        ->assertCreated()
        ->assertJsonPath('data.whatsapp', '11987654321')
        ->json('data.id');

    $this->actingAs($admin)->patchJson("/api/emergency-contacts/{$id}", ['phone' => '11911112222'])
        ->assertOk()
        ->assertJsonPath('data.whatsapp', '11911112222');
});

it('rejects same_as_phone for a number that cannot have whatsapp', function () {
    $admin = emergencyUser('admin');

    $this->actingAs($admin)
        ->postJson('/api/emergency-contacts', contactPayload(['same_as_phone' => true]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('whatsapp');
});

it('requires a valid crm for doctors and normalizes its case', function () {
    $admin = emergencyUser('admin');

    $this->actingAs($admin)->postJson('/api/emergency-contacts', doctorPayload(['crm' => null]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('crm');
    $this->actingAs($admin)->postJson('/api/emergency-contacts', doctorPayload(['crm' => 'abc']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('crm');
    $this->actingAs($admin)->postJson('/api/emergency-contacts', doctorPayload(['crm' => '142.890/sp']))
        ->assertCreated()
        ->assertJsonPath('data.crm', '142.890/SP');
});

it('requires a crm when an existing contact becomes a doctor', function () {
    $admin = emergencyUser('admin');
    $contact = EmergencyContact::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)
        ->patchJson("/api/emergency-contacts/{$contact->id}", ['type' => 'on_call_doctor'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('crm');
});

it('requires a resident for family contacts', function () {
    $admin = emergencyUser('admin');
    $resident = Resident::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload(['type' => 'family']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('resident_id');
    $this->actingAs($admin)
        ->postJson('/api/emergency-contacts', contactPayload(['type' => 'family', 'resident_id' => $resident->id]))
        ->assertCreated();
});

// ---------------------------------------------------------------------------
// SOS priority
// ---------------------------------------------------------------------------

it('rejects a repeated SOS priority within the same group', function () {
    $admin = emergencyUser('admin');
    EmergencyContact::factory()->create(['facility_id' => $admin->facility_id]);

    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sos_priority');
});

it('allows a repeated priority for doctors, other types and other facilities', function () {
    $admin = emergencyUser('admin');
    EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $admin->facility_id]);
    EmergencyContact::factory()->create();

    $this->actingAs($admin)->postJson('/api/emergency-contacts', doctorPayload())->assertCreated();
    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload())->assertCreated();
    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload(['type' => 'hospital']))->assertCreated();
});

it('allows the priority after a soft delete and for another resident', function () {
    $admin = emergencyUser('admin');
    $facilityId = $admin->facility_id;
    $residents = Resident::factory()->count(2)->create(['facility_id' => $facilityId]);

    EmergencyContact::factory()->create(['facility_id' => $facilityId])->delete();
    EmergencyContact::factory()->create([
        'facility_id' => $facilityId,
        'type' => EmergencyContactType::Family,
        'resident_id' => $residents[0]->id,
    ]);

    $this->actingAs($admin)->postJson('/api/emergency-contacts', contactPayload())->assertCreated();
    $this->actingAs($admin)
        ->postJson('/api/emergency-contacts', contactPayload(['type' => 'family', 'resident_id' => $residents[1]->id]))
        ->assertCreated();
});

it('ignores the contact itself when updating and checks the resulting group', function () {
    $admin = emergencyUser('admin');
    $facilityId = $admin->facility_id;
    $first = EmergencyContact::factory()->create(['facility_id' => $facilityId, 'sos_priority' => 1]);
    $second = EmergencyContact::factory()->create(['facility_id' => $facilityId, 'sos_priority' => 2]);

    $this->actingAs($admin)->patchJson("/api/emergency-contacts/{$first->id}", ['sos_priority' => 1])->assertOk();
    $this->actingAs($admin)->patchJson("/api/emergency-contacts/{$second->id}", ['sos_priority' => 1])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('sos_priority');
});

// ---------------------------------------------------------------------------
// Doctors on the on-call list
// ---------------------------------------------------------------------------

it('protects a doctor with a current or upcoming shift', function () {
    Carbon::setTestNow('2026-11-20 12:00:00');
    $admin = emergencyUser('admin');
    $doctor = EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $admin->facility_id]);
    OnCallShift::factory()->create([
        'facility_id' => $admin->facility_id,
        'emergency_contact_id' => $doctor->id,
    ]);

    $this->actingAs($admin)->deleteJson("/api/emergency-contacts/{$doctor->id}")->assertStatus(409);
    $this->actingAs($admin)->patchJson("/api/emergency-contacts/{$doctor->id}", ['type' => 'hospital'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('type');

    expect($doctor->refresh()->trashed())->toBeFalse();
});

it('protects a scheduled doctor even when the loaded contact is stale', function () {
    Carbon::setTestNow('2026-11-20 12:00:00');
    $admin = emergencyUser('admin');
    $contact = EmergencyContact::factory()->create(['facility_id' => $admin->facility_id]);
    $stale = EmergencyContact::findOrFail($contact->id);

    $contact->update(['type' => EmergencyContactType::OnCallDoctor, 'crm' => '142.890/SP']);
    OnCallShift::factory()->create([
        'facility_id' => $admin->facility_id,
        'emergency_contact_id' => $contact->id,
    ]);

    expect(fn () => app(EmergencyContactService::class)->update($stale, ['type' => 'hospital']))
        ->toThrow(ValidationException::class);
    expect($contact->refresh()->type)->toBe(EmergencyContactType::OnCallDoctor);
});

it('allows deleting a doctor whose shifts are over', function () {
    Carbon::setTestNow('2026-11-25 12:00:00');
    $admin = emergencyUser('admin');
    $doctor = EmergencyContact::factory()->onCallDoctor()->create(['facility_id' => $admin->facility_id]);
    OnCallShift::factory()->create([
        'facility_id' => $admin->facility_id,
        'emergency_contact_id' => $doctor->id,
    ]);

    $this->actingAs($admin)->deleteJson("/api/emergency-contacts/{$doctor->id}")->assertOk();
});

// ---------------------------------------------------------------------------
// New roles
// ---------------------------------------------------------------------------

it('gives a head nurse both roles, listing head_nurse first', function () {
    $admin = emergencyUser('admin');

    $response = $this->actingAs($admin)->postJson('/api/users', [
        'name' => 'Helena Souza',
        'email' => 'helena@example.com',
        'password' => 'passagem de turno no jardim',
        'role' => 'head_nurse',
    ])->assertCreated();

    expect($response->json('data.roles'))->toBe(['head_nurse', 'nurse']);
});

it('promotes and demotes a head nurse', function () {
    $admin = emergencyUser('admin');
    $nurse = emergencyUser('nurse', $admin->facility_id);

    $promoted = $this->actingAs($admin)->patchJson("/api/users/{$nurse->id}", ['role' => 'head_nurse'])->assertOk();
    expect($promoted->json('data.roles'))->toBe(['head_nurse', 'nurse']);

    $demoted = $this->actingAs($admin)->patchJson("/api/users/{$nurse->id}", ['role' => 'nurse'])->assertOk();
    expect($demoted->json('data.roles'))->toBe(['nurse']);
});

it('does not let a nurse promote themselves', function () {
    $nurse = emergencyUser('nurse');

    $this->actingAs($nurse)->patchJson("/api/users/{$nurse->id}", ['role' => 'head_nurse'])->assertForbidden();

    expect($nurse->refresh()->hasRole('head_nurse'))->toBeFalse();
});

it('keeps the nurse permissions of a head nurse', function () {
    expect(emergencyUser('head_nurse')->can('create', Resident::class))->toBeTrue();
});

it('counts a head nurse once in the staff coverage', function () {
    $headNurse = emergencyUser('head_nurse');
    StaffShift::factory()->create([
        'facility_id' => $headNurse->facility_id,
        'user_id' => $headNurse->id,
        'day_of_week' => 1,
    ]);

    $coverage = app(StaffCoverageService::class)->getDailyCoverage($headNurse->facility_id, 1);

    expect($coverage['roles'])->toHaveKey('nurse')
        ->and($coverage['roles'])->not->toHaveKey('head_nurse')
        ->and($coverage['totals']['work'])->toBe(1)
        ->and($coverage['totals']['employees'])->toBe(1);
});

it('lists a head nurse but not a doctor among the staff members', function () {
    $admin = emergencyUser('admin');
    $headNurse = emergencyUser('head_nurse', $admin->facility_id);
    $doctor = emergencyUser('doctor', $admin->facility_id);

    $members = collect($this->actingAs($admin)->getJson('/api/staff/members')->assertOk()->json('data'));

    expect($members->pluck('id')->all())->toContain($headNurse->id)->not->toContain($doctor->id)
        ->and($members->firstWhere('id', $headNurse->id)['roles'])->toBe(['head_nurse', 'nurse']);
});
