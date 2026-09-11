<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use DatabaseMigrations;

    public function test_login_with_valid_credentials(): void
    {
        $user = \App\Models\User::factory()->create();

        $response = $this->post('/api/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertStatus(200);

        $data = $response->json();

        $this->assertArrayHasKey('message', $data);
        $this->assertEquals('Login successful.', $data['message']);
    }

    public function test_login_with_invalid_credentials(): void
    {
        $response = $this->post('/api/login', [
            'email' => 'test@test.com',
            'password' => 'wrongpassword',
        ]);

        $response->assertStatus(422);

        $data = $response->json();

        $this->assertArrayHasKey('message', $data);
        $this->assertEquals('The provided credentials are incorrect.', $data['message']);
    }

    public function test_login_for_disabled_user_is_rejected(): void
    {
        $user = \App\Models\User::factory()->inactive()->create();

        $response = $this->post('/api/login', [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertStatus(422);

        $data = $response->json();

        $this->assertArrayHasKey('message', $data);
        $this->assertEquals('The provided credentials are incorrect.', $data['message']);
    }

    public function test_api_me_without_session_returns_401(): void
    {
        $response = $this->get('/api/me');

        $response->assertStatus(401);
    }

    public function test_api_me_with_authenticated_session(): void
    {
        $user = \App\Models\User::factory()->create();

        $this->actingAs($user, 'sanctum');

        $response = $this->get('/api/me');

        $response->assertStatus(200);

        $data = $response->json();

        $this->assertArrayHasKey('email', $data['data']);
        $this->assertEquals($user->email, $data['data']['email']);
    }
}