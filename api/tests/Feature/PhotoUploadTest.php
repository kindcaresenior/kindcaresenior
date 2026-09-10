<?php

use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Resident;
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
    $this->user = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
    $this->resident = Resident::factory()->create(['facility_id' => $this->facility->id]);
});

it('configures the avatars disk to public/images/avatar', function () {
    expect(config('filesystems.disks.avatars.root'))->toBe(public_path('images/avatar'));
});

it('uploads a user photo and stores only uuid.ext in the database', function () {
    Event::fake([RecordModified::class]);

    $response = $this->actingAs($this->admin)->postJson('/api/users/'.$this->user->id.'/photo', [
        'photo' => UploadedFile::fake()->create('foto.jpg', 10, 'image/jpeg'),
    ]);

    $response->assertStatus(200);

    $filename = $this->user->refresh()->photo_url;

    expect($filename)->toMatch('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/')
        ->and(Str::contains($filename, ['/', '://']))->toBeFalse()
        ->and(Storage::disk('avatars')->exists($filename))->toBeTrue()
        ->and($response->json('photo_url'))->toBe(asset('images/avatar/'.$filename));

    Event::assertDispatched(RecordModified::class);
});

it('uploads a resident photo and stores only uuid.ext in the database', function () {
    Event::fake([RecordModified::class]);

    $response = $this->actingAs($this->admin)->postJson('/api/residents/'.$this->resident->id.'/photo', [
        'photo' => UploadedFile::fake()->image('foto.png'),
    ]);

    $response->assertStatus(200);

    $filename = $this->resident->refresh()->photo_url;

    expect($filename)->toMatch('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/')
        ->and(Str::contains($filename, ['/', '://']))->toBeFalse()
        ->and(Storage::disk('avatars')->exists($filename))->toBeTrue()
        ->and($response->json('photo_url'))->toBe(asset('images/avatar/'.$filename));

    Event::assertDispatched(RecordModified::class);
});

it('supports webp uploads', function () {
    $response = $this->actingAs($this->admin)->postJson('/api/users/'.$this->user->id.'/photo', [
        'photo' => UploadedFile::fake()->create('foto.webp', 10, 'image/webp'),
    ]);

    $response->assertStatus(200);
    expect($this->user->refresh()->photo_url)->toMatch('/\.webp$/');
});

it('returns the public url in the user resource', function () {
    $filename = '550e8400-e29b-41d4-a716-446655440000.jpg';
    $this->user->update(['photo_url' => $filename]);

    $response = $this->actingAs($this->admin)->getJson('/api/users/'.$this->user->id);

    $response->assertStatus(200)
        ->assertJsonPath('data.photo_url', asset('images/avatar/'.$filename));
});

it('returns the public url in the resident resource', function () {
    $filename = '550e8400-e29b-41d4-a716-446655440000.jpg';
    $this->resident->update(['photo_url' => $filename]);

    $response = $this->actingAs($this->admin)->getJson('/api/residents/'.$this->resident->id);

    $response->assertStatus(200)
        ->assertJsonPath('data.photo_url', asset('images/avatar/'.$filename));
});

it('does not double-wrap a legacy absolute photo_url stored in the database', function () {
    $legacyUrl = 'https://cdn.example.com/images/avatar/550e8400.jpg';
    $this->user->update(['photo_url' => $legacyUrl]);
    $this->resident->update(['photo_url' => $legacyUrl]);

    $this->actingAs($this->admin)->getJson('/api/users/'.$this->user->id)
        ->assertOk()
        ->assertJsonPath('data.photo_url', $legacyUrl);

    $this->actingAs($this->admin)->getJson('/api/residents/'.$this->resident->id)
        ->assertOk()
        ->assertJsonPath('data.photo_url', $legacyUrl);
});

it('returns null in the resource when there is no photo', function () {
    $this->actingAs($this->admin)->getJson('/api/users/'.$this->user->id)
        ->assertOk()
        ->assertJsonPath('data.photo_url', null);

    $this->actingAs($this->admin)->getJson('/api/residents/'.$this->resident->id)
        ->assertOk()
        ->assertJsonPath('data.photo_url', null);
});

it('replaces a photo and deletes the old file from the avatars disk', function () {
    Storage::disk('avatars')->put('old-550e8400.jpg', 'old-bytes');
    $this->user->update(['photo_url' => 'old-550e8400.jpg']);

    $response = $this->actingAs($this->admin)->postJson('/api/users/'.$this->user->id.'/photo', [
        'photo' => UploadedFile::fake()->create('nova.jpg', 10, 'image/jpeg'),
    ]);

    $response->assertStatus(200);
    $newFilename = $this->user->refresh()->photo_url;

    expect(Storage::disk('avatars')->exists('old-550e8400.jpg'))->toBeFalse()
        ->and(Storage::disk('avatars')->exists($newFilename))->toBeTrue();
});

it('removes a user photo and deletes the physical file', function () {
    Storage::disk('avatars')->put('550e8400.jpg', 'bytes');
    $this->user->update(['photo_url' => '550e8400.jpg']);

    $response = $this->actingAs($this->admin)->deleteJson('/api/users/'.$this->user->id.'/photo');

    $response->assertStatus(200)
        ->assertJsonPath('photo_url', null);

    expect($this->user->refresh()->photo_url)->toBeNull()
        ->and(Storage::disk('avatars')->exists('550e8400.jpg'))->toBeFalse();
});

it('removes a resident photo and deletes the physical file', function () {
    Storage::disk('avatars')->put('550e8400.jpg', 'bytes');
    $this->resident->update(['photo_url' => '550e8400.jpg']);

    $response = $this->actingAs($this->admin)->deleteJson('/api/residents/'.$this->resident->id.'/photo');

    $response->assertStatus(200)
        ->assertJsonPath('photo_url', null);

    expect($this->resident->refresh()->photo_url)->toBeNull()
        ->and(Storage::disk('avatars')->exists('550e8400.jpg'))->toBeFalse();
});

it('rejects non-image uploads for users', function () {
    $response = $this->actingAs($this->admin)->postJson('/api/users/'.$this->user->id.'/photo', [
        'photo' => UploadedFile::fake()->create('documento.txt', 100),
    ]);

    $response->assertStatus(422);
    expect($this->user->refresh()->photo_url)->toBeNull();
});

it('rejects non-image uploads for residents', function () {
    $response = $this->actingAs($this->admin)->postJson('/api/residents/'.$this->resident->id.'/photo', [
        'photo' => UploadedFile::fake()->create('documento.txt', 100),
    ]);

    $response->assertStatus(422);
    expect($this->resident->refresh()->photo_url)->toBeNull();
});

it('dispatches RecordModified when a photo is removed', function () {
    Event::fake([RecordModified::class]);

    $this->user->update(['photo_url' => '550e8400.jpg']);

    $this->actingAs($this->admin)->deleteJson('/api/users/'.$this->user->id.'/photo')->assertOk();

    Event::assertDispatched(RecordModified::class);
});
