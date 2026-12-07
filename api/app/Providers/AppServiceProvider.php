<?php

namespace App\Providers;

use App\Models\Medication;
use App\Observers\MedicationObserver;
use App\Policies\DashboardPolicy;
use App\Policies\KitchenProductionPolicy;
use App\Policies\SeniorNutriDashboardPolicy;
use App\Support\SessionLifetime;
use Illuminate\Support\Facades\Gate;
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

        Gate::define('dashboard.view', [DashboardPolicy::class, 'view']);
        Gate::define('kitchen-production.view', [KitchenProductionPolicy::class, 'viewAny']);
        Gate::define('senior-nutri-dashboard.view', [SeniorNutriDashboardPolicy::class, 'viewAny']);

        // Runs before Sanctum updates last_used_at: a refused request never renews the token.
        Sanctum::authenticateAccessTokensUsing(
            fn (PersonalAccessToken $token, bool $isValid) => $isValid && ! SessionLifetime::hasExpired($token),
        );
    }
}
