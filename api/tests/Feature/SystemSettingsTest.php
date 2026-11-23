<?php

use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->create(['facility_id' => $facility->id]);
    $this->nurse = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id]);
    $this->values = ['medication_early_minutes' => 15, 'medication_late_minutes' => 40, 'default_timezone' => 'America/Sao_Paulo'];
});

it('restricts settings to administrators and persists values immediately', function () {
    $this->actingAs($this->nurse)->getJson('/api/settings')->assertForbidden();
    $this->actingAs($this->nurse)->putJson('/api/settings', $this->values)->assertForbidden();
    $this->actingAs($this->admin)->getJson('/api/settings')->assertOk()->assertJsonPath('data.medication_early_minutes', 30);
    $this->actingAs($this->admin)->putJson('/api/settings', $this->values)->assertOk()->assertJsonPath('data.medication_early_minutes', 15);
    $this->actingAs($this->admin)->getJson('/api/settings')->assertOk()->assertJsonPath('data.medication_late_minutes', 40);
});

it('rejects invalid settings', function () {
    $this->actingAs($this->admin)->putJson('/api/settings', ['medication_early_minutes' => -1, 'medication_late_minutes' => 1441, 'default_timezone' => 'invalid'])->assertUnprocessable()->assertJsonValidationErrors(['medication_early_minutes', 'medication_late_minutes', 'default_timezone']);
});

it('audits settings with the saved row ids and the administrator', function () {
    Event::fake([RecordModified::class]);

    $this->actingAs($this->admin)->putJson('/api/settings', [...$this->values, 'default_timezone' => 'America/Manaus'])->assertOk();

    foreach (SystemSetting::all() as $setting) {
        Event::assertDispatched(RecordModified::class, fn ($event) => $event->modelClass === SystemSetting::class
            && $event->modelId === (string) $setting->id
            && $event->userId === (string) $this->admin->id
        );
    }
    Event::assertDispatchedTimes(RecordModified::class, 3);
});

it('leaves all saved settings unchanged and emits no audit event when validation fails', function () {
    $this->actingAs($this->admin)->putJson('/api/settings', $this->values)->assertOk();
    Event::fake([RecordModified::class]);

    $this->actingAs($this->admin)->putJson('/api/settings', [
        'medication_early_minutes' => 20,
        'medication_late_minutes' => -1,
        'default_timezone' => 'America/Manaus',
    ])->assertUnprocessable();

    $this->actingAs($this->admin)->getJson('/api/settings')->assertJsonPath('data.medication_early_minutes', 15)
        ->assertJsonPath('data.medication_late_minutes', 40)
        ->assertJsonPath('data.default_timezone', 'America/Sao_Paulo');
    Event::assertNotDispatched(RecordModified::class);
});

it('audits only the settings whose value changed', function () {
    $this->actingAs($this->admin)->putJson('/api/settings', $this->values)->assertOk();
    Event::fake([RecordModified::class]);

    $this->actingAs($this->admin)->putJson('/api/settings', [...$this->values, 'medication_late_minutes' => 45])->assertOk()
        ->assertJsonPath('data.medication_late_minutes', 45);

    $row = SystemSetting::where('key', 'medication_late_minutes')->first();
    Event::assertDispatchedTimes(RecordModified::class, 1);
    Event::assertDispatched(RecordModified::class, fn ($event) => $event->modelId === (string) $row->id);
});

it('does not audit an unchanged save', function () {
    $this->actingAs($this->admin)->putJson('/api/settings', $this->values)->assertOk();
    Event::fake([RecordModified::class]);

    $this->actingAs($this->admin)->putJson('/api/settings', $this->values)->assertOk();

    Event::assertNotDispatched(RecordModified::class);
});

it('requires authentication', function () {
    $this->getJson('/api/settings')->assertUnauthorized();
    $this->putJson('/api/settings', $this->values)->assertUnauthorized();
});
