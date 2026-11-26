<?php

use App\Models\Facility;
use App\Models\User;
use Database\Seeders\PermissionSeeder;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

it('exposes Content-Disposition so the SPA can read the CSV file name', function () {
    $user = User::factory()->withRole('admin')->create(['facility_id' => Facility::factory()->create()->id]);

    $response = $this->actingAs($user)
        ->withHeaders(['Origin' => 'http://localhost:5173'])
        ->get('/api/reports/occupancy/export')
        ->assertOk();

    expect($response->headers->get('Content-Disposition'))->toContain('filename=occupancy-');
    expect($response->headers->get('Access-Control-Expose-Headers'))->toContain('Content-Disposition');
});
