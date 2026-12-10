<?php

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AuditLog;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    $this->facilityA = Facility::factory()->create();
    $this->facilityB = Facility::factory()->create();

    $this->adminA = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityA->id]);
    $this->adminB = User::factory()->withRole('admin')->create(['facility_id' => $this->facilityB->id]);
    $this->nurseA = User::factory()->withRole('nurse')->create(['facility_id' => $this->facilityA->id]);
    $this->caregiverA = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facilityA->id]);
    $this->familiar = User::factory()->withRole('familiar')->create(['facility_id' => $this->facilityA->id]);

    $this->residentA = Resident::factory()->create(['facility_id' => $this->facilityA->id]);
    $this->residentB = Resident::factory()->create(['facility_id' => $this->facilityB->id]);

    $this->logA = AuditLog::create([
        'user_id' => $this->nurseA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => NursingNote::class,
        'model_id' => 1,
        'action' => 'create',
    ]);
});

it('admin of facility A lists recent activity from facility A', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200)->assertJsonFragment([
        'action' => 'create',
        'model_type' => NursingNote::class,
    ]);
});

it('formats activity items using AuditLogResource', function () {
    $response = $this->actingAs($this->nurseA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200)
        ->assertJsonStructure([
            'data' => [[
                'id',
                'action',
                'model_type',
                'user' => ['id', 'name'],
                'resident' => ['id', 'name'],
                'created_at',
            ]],
        ])
        ->assertJsonMissingPath('data.0.ip_address');
});

it('nurse and caregiver of facility A list recent activity', function () {
    $this->actingAs($this->nurseA)->getJson('/api/dashboard/activity')->assertStatus(200);
    $this->actingAs($this->caregiverA)->getJson('/api/dashboard/activity')->assertStatus(200);
});

it('family member of facility A cannot list recent activity (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/dashboard/activity');

    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('unauthenticated visitor cannot list recent activity (401)', function () {
    $this->getJson('/api/dashboard/activity')->assertStatus(401);
});

it('admin of facility A cannot view activity from facility B', function () {
    AuditLog::create([
        'user_id' => $this->adminB->id,
        'resident_id' => $this->residentB->id,
        'model_type' => NursingNote::class,
        'model_id' => 2,
        'action' => 'update',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200)
        ->assertJsonFragment(['action' => 'create'])
        ->assertJsonMissing(['action' => 'update']);
});

it('returns at most 10 activity items', function () {
    for ($index = 1; $index <= 12; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => null,
            'model_type' => User::class,
            'model_id' => $this->adminA->id,
            'action' => 'update',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    $response->assertStatus(200);
    expect(count($response->json('data')))->toBe(10);
});

it('does not dispatch audit events when reading the feed', function () {
    Event::fake([RecordAccessed::class, RecordModified::class]);

    $this->actingAs($this->adminA)->getJson('/api/dashboard/activity');

    Event::assertNotDispatched(RecordAccessed::class);
    Event::assertNotDispatched(RecordModified::class);
});

// History endpoint tests

it('admin of facility A lists the full history of facility A', function () {
    for ($index = 1; $index <= 24; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => $this->residentA->id,
            'model_type' => NursingNote::class,
            'model_id' => $index,
            'action' => 'create',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200);
    expect(count($response->json('data')))->toBe(10);
    expect($response->json('meta.total'))->toBe(25);
    expect($response->json('meta.per_page'))->toBe(10);
    expect($response->json('meta.last_page'))->toBe(3);
});

it('history returns paginated records', function () {
    for ($index = 1; $index <= 14; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => $this->residentA->id,
            'model_type' => NursingNote::class,
            'model_id' => $index,
            'action' => 'create',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?page=2');

    $response->assertStatus(200);
    expect($response->json('meta.current_page'))->toBe(2);
    expect(count($response->json('data')))->toBe(5);
});

it('history orders records from newest to oldest', function () {
    $log1 = AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => NursingNote::class,
        'model_id' => 1,
        'action' => 'create',
    ]);

    $log2 = AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => User::class,
        'model_id' => $this->adminA->id,
        'action' => 'update',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200);
    $data = $response->json('data');
    expect(strtotime($data[0]['created_at']))->toBeGreaterThanOrEqual(strtotime($data[1]['created_at']));
});

it('unauthenticated user cannot access history (401)', function () {
    $this->getJson('/api/dashboard/history')->assertStatus(401);
});

it('family member of facility A cannot access history (403)', function () {
    $response = $this->actingAs($this->familiar)->getJson('/api/dashboard/history');
    $response->assertForbidden()->assertJsonPath('message', 'This action is unauthorized.');
});

it('admin of facility A cannot view facility B history', function () {
    AuditLog::create([
        'user_id' => $this->adminB->id,
        'resident_id' => $this->residentB->id,
        'model_type' => NursingNote::class,
        'model_id' => 1,
        'action' => 'create',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200);
    $data = $response->json('data');
    foreach ($data as $item) {
        expect($item['resident']['id'])->not->toBe($this->residentB->id);
    }
});

it('nurse and caregiver can access history', function () {
    $this->actingAs($this->nurseA)->getJson('/api/dashboard/history')->assertStatus(200);
    $this->actingAs($this->caregiverA)->getJson('/api/dashboard/history')->assertStatus(200);
});

it('history includes the user role', function () {
    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history');

    $response->assertStatus(200)
        ->assertJsonStructure([
            'data' => [
                [
                    'user' => ['id', 'name', 'role'],
                ],
            ],
        ]);
});

it('history rejects an invalid page (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?page=abc')
        ->assertStatus(422)
        ->assertJsonValidationErrors('page');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?page=0')
        ->assertStatus(422)
        ->assertJsonValidationErrors('page');
});

it('history rejects an invalid per_page (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?per_page=-5')
        ->assertStatus(422)
        ->assertJsonValidationErrors('per_page');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?per_page=0')
        ->assertStatus(422)
        ->assertJsonValidationErrors('per_page');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?per_page=999')
        ->assertStatus(422)
        ->assertJsonValidationErrors('per_page');
});

it('history respects the supplied per_page', function () {
    for ($index = 1; $index <= 5; $index++) {
        AuditLog::create([
            'user_id' => $this->adminA->id,
            'resident_id' => $this->residentA->id,
            'model_type' => NursingNote::class,
            'model_id' => $index,
            'action' => 'create',
        ]);
    }

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?per_page=3');

    $response->assertStatus(200)
        ->assertJsonFragment(['per_page' => 3])
        ->assertJsonFragment(['total' => 6])
        ->assertJsonFragment(['last_page' => 2]);
});

it('history filters by update action', function () {
    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => User::class,
        'model_id' => $this->adminA->id,
        'action' => 'update',
    ]);

    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => NursingNote::class,
        'model_id' => 7,
        'action' => 'view',
    ]);

    $response = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?action=update');

    $response->assertStatus(200);
    expect($response->json('meta.total'))->toBe(1);
    expect($response->json('data.0.action'))->toBe('update');
});

it('history filters by multiple model_type values', function () {
    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => Medication::class,
        'model_id' => 1,
        'action' => 'create',
    ]);

    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => User::class,
        'model_id' => $this->adminA->id,
        'action' => 'view',
    ]);

    $url = sprintf(
        '/api/dashboard/history?model_type[]=%s&model_type[]=%s',
        urlencode(NursingNote::class),
        urlencode(Medication::class),
    );

    $response = $this->actingAs($this->adminA)->getJson($url);

    $response->assertStatus(200);
    expect($response->json('meta.total'))->toBe(2);
});

it('history rejects an invalid action (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?action=rename')
        ->assertStatus(422)
        ->assertJsonValidationErrors('action');
});

it('history rejects an invalid model_type (422)', function () {
    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?model_type[]=')
        ->assertStatus(422)
        ->assertJsonValidationErrors('model_type.0');

    $this->actingAs($this->adminA)
        ->getJson('/api/dashboard/history?model_type='.urlencode(NursingNote::class))
        ->assertStatus(422)
        ->assertJsonValidationErrors('model_type');
});

it('the feed leaves out view (access) events', function () {
    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => Medication::class,
        'model_id' => 1,
        'action' => 'view',
    ]);

    $actions = collect($this->actingAs($this->adminA)->getJson('/api/dashboard/activity')->assertOk()->json('data'))->pluck('action');

    expect($actions->all())->toBe(['create']);
});

it('the history leaves out view events unless action=view is requested', function () {
    AuditLog::create([
        'user_id' => $this->adminA->id,
        'resident_id' => $this->residentA->id,
        'model_type' => Medication::class,
        'model_id' => 1,
        'action' => 'view',
    ]);

    $default = $this->actingAs($this->adminA)->getJson('/api/dashboard/history')->assertOk();
    expect(collect($default->json('data'))->pluck('action')->unique()->all())->toBe(['create']);

    $views = $this->actingAs($this->adminA)->getJson('/api/dashboard/history?action=view')->assertOk();
    expect($views->json('meta.total'))->toBe(1)->and($views->json('data.0.action'))->toBe('view');
});

it('the feed leaves out system events (no user) but the history keeps them', function () {
    $system = AuditLog::create([
        'user_id' => null,
        'resident_id' => $this->residentA->id,
        'model_type' => Medication::class,
        'model_id' => 1,
        'action' => 'update',
    ]);

    $feed = collect($this->actingAs($this->adminA)->getJson('/api/dashboard/activity')->assertOk()->json('data'))->pluck('id');
    expect($feed->all())->toBe([$this->logA->id]);

    $history = collect($this->actingAs($this->adminA)->getJson('/api/dashboard/history')->assertOk()->json('data'))->pluck('id');
    expect($history->contains($system->id))->toBeTrue();
});
