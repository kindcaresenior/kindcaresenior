<?php

use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Database\Events\TransactionCommitting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Sleep;

beforeEach(function () {
    Sleep::fake();
    config(['app.web_url' => 'https://client.example/', 'auth.password_recovery_min_response_ms' => 1000]);
    $this->seed(PermissionSeeder::class);
    $this->user = User::factory()->withRole('caregiver')->create();
});

it('rolls back the token and queued job when the database transaction is lost before commit', function () {
    Exceptions::fake();
    $expected = $this->postJson('/api/forgot-password', ['email' => 'unknown@example.com'])->assertOk()->json();
    $rowsAtCommit = null;
    DB::getEventDispatcher()->listen(TransactionCommitting::class, function (TransactionCommitting $event) use (&$rowsAtCommit) {
        if ($rowsAtCommit !== null) {
            return;
        }

        $rowsAtCommit = [
            $event->connection->table('password_reset_tokens')->count(),
            $event->connection->table('jobs')->count(),
        ];

        // Simulate the server discarding the open transaction before PDO can commit it.
        $event->connection->getPdo()->rollBack();
    });

    $email = ['email' => $this->user->email];
    $this->postJson('/api/forgot-password', $email)->assertExactJson($expected);

    expect($rowsAtCommit)->toBe([1, 1]);
    $this->assertDatabaseCount('password_reset_tokens', 0);
    $this->assertDatabaseCount('jobs', 0);
    Exceptions::assertReported(RuntimeException::class);

    $this->postJson('/api/forgot-password', $email)->assertExactJson($expected);
    $this->assertDatabaseCount('password_reset_tokens', 1);
    $this->assertDatabaseCount('jobs', 1);
});
