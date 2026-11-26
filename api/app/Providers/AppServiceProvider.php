<?php

namespace App\Providers;

use App\Models\Medication;
use App\Observers\MedicationObserver;
use Illuminate\Support\ServiceProvider;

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
    }
}
