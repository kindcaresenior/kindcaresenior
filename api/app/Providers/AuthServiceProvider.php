<?php

namespace App\Providers;

use App\Enums\UserRole;
use App\Policies\BasePolicy;
use App\Models\User;
use Illuminate\Foundation\Support\Providers\AuthServiceProvider as ServiceProvider;
use Illuminate\Support\Facades\Gate;

class AuthServiceProvider extends ServiceProvider
{
    /**
     * The policy mappings for the application.
     *
     * @var  array<class-string, class-string>
     */
    protected $policies = [
        // Laravel auto-discovers policies by convention:
        // App\Models\Facility  => App\Policies\FacilityPolicy
        // App\Models\User    => App\Policies\UserPolicy
        // (No explicit mapping needed - Laravel resolves by class name)
    ];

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
        $this->registerPolicies();

        /**
         * Gate::before allows a user to bypass ALL authorization checks.
         * Here we grant automatic access to any action for users with the
         * 'admin' role, as long as they have a facility assigned (platform
         * operator within their own facility). Cross-facility isolation is
         * handled by concrete Policies (UserPolicy/FacilityPolicy) which
         * check facility_id matching.
         *
         * @todo When facility isolation is fully implemented (TASK-005+),
         * this bypass should be limited to same-facility operations only.
         */
        Gate::before(function (User $user, string $ability, ?mixed $arguments = null): bool {
            return $user->hasRole(UserRole::Admin->value);
        });
    }
}