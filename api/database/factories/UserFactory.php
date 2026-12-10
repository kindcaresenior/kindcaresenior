<?php

namespace Database\Factories;

use App\Enums\Status;
use App\Models\Facility;
use App\Models\User;
use App\Services\TermsService;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'facility_id' => Facility::factory(),
            'status' => Status::Active,
            'photo_url' => null,
            'password_must_change' => false,
        ];
    }

    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => Status::Inactive,
        ]);
    }

    public function withRole(string $role): static
    {
        return $this->afterCreating(function (User $user) use ($role) {
            $user->assignRole($role);
        });
    }

    public function mustChangePassword(): static
    {
        return $this->state(fn () => User::temporaryPasswordAttributes());
    }

    /** Creates a test account with an acceptance of the current final Terms. */
    public function withAcceptedTerms(): static
    {
        return $this->afterCreating(fn (User $user) => app(TermsService::class)->acceptCurrentFor($user));
    }
}
