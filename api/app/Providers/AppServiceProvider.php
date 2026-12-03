<?php

namespace App\Providers;

use App\Models\Medication;
use App\Observers\MedicationObserver;
use App\Support\SessionLifetime;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Medication::observe(MedicationObserver::class);

        // Runs before Sanctum updates last_used_at: a refused request never renews the token.
        Sanctum::authenticateAccessTokensUsing(
            fn (PersonalAccessToken $token, bool $isValid) => $isValid && ! SessionLifetime::hasExpired($token),
        );
    }
}
