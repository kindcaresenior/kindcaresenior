<?php

use App\Events\RecordModified;
use App\Models\Employee;
use App\Models\Facility;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);

    Storage::fake('avatars');

    $this->facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]);
    $this->employee = Employee::factory()->create(['facility_id' => $this->facility->id]);
});

it('forbids nurses from changing employee photos', function () {
    $nurse = User::factory()->withRole('nurse')->create(['facility_id' => $this->facility->id]);
    $this->actingAs($nurse)->postJson('/api/employees/'.$this->employee->id.'/photo', [
        'photo' => UploadedFile::fake()->create('photo.jpg', 10, 'image/jpeg'),
    ])->assertForbidden();
    $this->deleteJson('/api/employees/'.$this->employee->id.'/photo')->assertForbidden();
});

it('uploads an employee photo and stores only uuid.ext in the database', function () {
    Event::fake([RecordModified::class]);

    $response = $this->actingAs($this->admin)->postJson('/api/employees/'.$this->employee->id.'/photo', [
        'photo' => UploadedFile::fake()->create('foto.jpg', 10, 'image/jpeg'),
    ]);

    $response->assertStatus(200);

    $filename = $this->employee->refresh()->photo_url;

    expect($filename)->toMatch('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/')
        ->and(Str::contains($filename, ['/', '://']))->toBeFalse()
        ->and(Storage::disk('avatars')->exists($filename))->toBeTrue()
        ->and($response->json('photo_url'))->toBe(asset('images/avatar/'.$filename));

    Event::assertDispatched(RecordModified::class);
});

it('supports webp uploads for employees', function () {
    $response = $this->actingAs($this->admin)->postJson('/api/employees/'.$this->employee->id.'/photo', [
        'photo' => UploadedFile::fake()->create('foto.webp', 10, 'image/webp'),
    ]);

    $response->assertStatus(200);
    expect($this->employee->refresh()->photo_url)->toMatch('/\.webp$/');
});

it('returns the public url in the employee resource', function () {
    $filename = '550e8400-e29b-41d4-a716-446655440000.jpg';
    $this->employee->update(['photo_url' => $filename]);

    $response = $this->actingAs($this->admin)->getJson('/api/employees/'.$this->employee->id);

    $response->assertStatus(200)
        ->assertJsonPath('data.photo_url', asset('images/avatar/'.$filename));
});

it('does not double-wrap a legacy absolute photo_url in the employee resource', function () {
    $legacyUrl = 'https://cdn.example.com/images/avatar/550e8400.jpg';
    $this->employee->update(['photo_url' => $legacyUrl]);

    $this->actingAs($this->admin)->getJson('/api/employees/'.$this->employee->id)
        ->assertOk()
        ->assertJsonPath('data.photo_url', $legacyUrl);
});

it('returns null in the employee resource when there is no photo', function () {
    $this->actingAs($this->admin)->getJson('/api/employees/'.$this->employee->id)
        ->assertOk()
        ->assertJsonPath('data.photo_url', null);
});

it('replaces an employee photo and deletes the old file from the avatars disk', function () {
    Storage::disk('avatars')->put('old-550e8400.jpg', 'old-bytes');
    $this->employee->update(['photo_url' => 'old-550e8400.jpg']);

    $response = $this->actingAs($this->admin)->postJson('/api/employees/'.$this->employee->id.'/photo', [
        'photo' => UploadedFile::fake()->create('nova.jpg', 10, 'image/jpeg'),
    ]);

    $response->assertStatus(200);
    $newFilename = $this->employee->refresh()->photo_url;

    expect(Storage::disk('avatars')->exists('old-550e8400.jpg'))->toBeFalse()
        ->and(Storage::disk('avatars')->exists($newFilename))->toBeTrue();
});

it('removes an employee photo and deletes the physical file', function () {
    Storage::disk('avatars')->put('550e8400.jpg', 'bytes');
    $this->employee->update(['photo_url' => '550e8400.jpg']);

    $response = $this->actingAs($this->admin)->deleteJson('/api/employees/'.$this->employee->id.'/photo');

    $response->assertStatus(200)
        ->assertJsonPath('photo_url', null);

    expect($this->employee->refresh()->photo_url)->toBeNull()
        ->and(Storage::disk('avatars')->exists('550e8400.jpg'))->toBeFalse();
});

it('rejects non-image uploads for employees', function () {
    $response = $this->actingAs($this->admin)->postJson('/api/employees/'.$this->employee->id.'/photo', [
        'photo' => UploadedFile::fake()->create('documento.txt', 100),
    ]);

    $response->assertStatus(422);
    expect($this->employee->refresh()->photo_url)->toBeNull();
});

it('dispatches RecordModified when an employee photo is removed', function () {
    Event::fake([RecordModified::class]);

    $this->employee->update(['photo_url' => '550e8400.jpg']);

    $this->actingAs($this->admin)->deleteJson('/api/employees/'.$this->employee->id.'/photo')->assertOk();

    Event::assertDispatched(RecordModified::class);
});
