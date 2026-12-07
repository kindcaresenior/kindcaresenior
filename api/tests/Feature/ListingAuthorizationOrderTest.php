<?php

use App\Models\User;
use Database\Seeders\PermissionSeeder;

it('authorizes list requests before validating filters', function (string $path, string $field) {
    $this->seed(PermissionSeeder::class);

    $url = "/api/{$path}?{$field}=invalid";

    $this->actingAs(User::factory()->withRole('familiar')->create())
        ->getJson($url)
        ->assertForbidden()
        ->assertJsonPath('message', 'This action is unauthorized.');

    $this->actingAs(User::factory()->withRole('admin')->create())
        ->getJson($url)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'residents' => ['residents', 'withTrashed'],
    'medications' => ['medications', 'status'],
    'medication schedules' => ['medication-schedules', 'date'],
    'medication stock alerts' => ['medications/stock-alerts', 'status'],
]);
