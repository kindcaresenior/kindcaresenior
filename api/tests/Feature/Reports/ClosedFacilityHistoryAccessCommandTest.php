<?php

use App\Enums\Status;
use App\Models\Facility;
use App\Models\User;
use App\Policies\ReportPolicy;
use Database\Seeders\PermissionSeeder;

/* TASK-768a: reports:closed-history-access grants and revokes the direct permission. */

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->closed = Facility::factory()->closed()->create();
    $this->holds = fn (User $user) => $user->fresh()->hasDirectPermission(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION);
});

it('grants the permission to an active admin and lists the holders', function () {
    $admin = User::factory()->withRole('admin')->create(['facility_id' => null, 'email' => 'root@example.com']);
    $this->artisan('reports:closed-history-access', ['email' => 'root@example.com'])
        ->expectsOutputToContain('Permission granted to root@example.com.')
        ->expectsOutputToContain('root@example.com')
        ->assertSuccessful();
    expect(($this->holds)($admin))->toBeTrue()
        ->and(app(ReportPolicy::class)->viewClosedFacilityHistory($admin->fresh()))->toBeTrue();
    $this->actingAs($admin->fresh())->getJson('/api/reports/nursing-evolutions?facility_id='.$this->closed->id)->assertOk();
});

it('refuses to grant to a missing, inactive or non-admin user', function () {
    $inactive = User::factory()->withRole('admin')->inactive()->create(['email' => 'inactive@example.com']);
    $nurse = User::factory()->withRole('nurse')->create(['email' => 'nurse@example.com']);
    $this->artisan('reports:closed-history-access', ['email' => 'missing@example.com'])
        ->expectsOutputToContain('No user found with this email.')->assertFailed();
    $this->artisan('reports:closed-history-access', ['email' => 'inactive@example.com'])
        ->expectsOutputToContain('The user is inactive.')->assertFailed();
    $this->artisan('reports:closed-history-access', ['email' => 'nurse@example.com'])
        ->expectsOutputToContain('The user is not an admin.')->assertFailed();
    expect(($this->holds)($inactive))->toBeFalse()->and(($this->holds)($nurse))->toBeFalse();
});

it('revokes from an inactive user and from a former admin, refusing only a missing email', function () {
    $inactive = User::factory()->withRole('admin')->create(['email' => 'inactive@example.com']);
    $former = User::factory()->withRole('admin')->create(['email' => 'former@example.com']);
    foreach ([$inactive, $former] as $user) {
        $user->givePermissionTo(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION);
    }
    $inactive->update(['status' => Status::Inactive]);
    $former->syncRoles(['nurse']);

    $this->artisan('reports:closed-history-access', ['email' => 'inactive@example.com', '--revoke' => true])
        ->expectsOutputToContain('Permission revoked from inactive@example.com.')
        ->expectsOutputToContain('former@example.com')
        ->assertSuccessful();
    $this->artisan('reports:closed-history-access', ['email' => 'former@example.com', '--revoke' => true])
        ->expectsOutputToContain('Nobody holds the permission.')
        ->assertSuccessful();
    $this->artisan('reports:closed-history-access', ['email' => 'missing@example.com', '--revoke' => true])
        ->expectsOutputToContain('No user found with this email.')->assertFailed();
    expect(($this->holds)($inactive))->toBeFalse()->and(($this->holds)($former))->toBeFalse();
});

it('does not bring a revoked grant back on reactivation or when the admin role returns', function () {
    $admin = User::factory()->withRole('admin')->create(['email' => 'root@example.com']);
    $this->artisan('reports:closed-history-access', ['email' => 'root@example.com'])->assertSuccessful();
    $admin->update(['status' => Status::Inactive]);
    $admin->syncRoles(['nurse']);
    $this->artisan('reports:closed-history-access', ['email' => 'root@example.com', '--revoke' => true])->assertSuccessful();

    $admin->update(['status' => Status::Active]);
    $admin->syncRoles(['admin']);
    $admin = $admin->fresh();
    expect(app(ReportPolicy::class)->viewClosedFacilityHistory($admin))->toBeFalse();
    $this->actingAs($admin)->getJson('/api/reports/nursing-evolutions?facility_id='.$this->closed->id)->assertForbidden();
});

it('lists a deleted account that still holds the permission', function () {
    $deleted = User::factory()->withRole('admin')->create(['email' => 'deleted@example.com']);
    $deleted->givePermissionTo(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION);
    $deleted->delete();
    User::factory()->withRole('admin')->create(['email' => 'root@example.com']);

    $this->artisan('reports:closed-history-access', ['email' => 'root@example.com'])
        // The table is written at once: one expectation checks the row.
        ->expectsOutputToContain('deleted@example.com | deleted')
        ->assertSuccessful();
});
