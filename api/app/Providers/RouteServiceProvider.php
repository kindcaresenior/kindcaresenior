<?php

namespace App\Providers;

use Illuminate\Foundation\Support\Providers\RouteServiceProvider as ServiceProvider;
use Illuminate\Support\Facades\Route;

class RouteServiceProvider extends ServiceProvider
{
    /**
     * The path to the "routes" folder.
     *
     * @var string
     */
    protected $namespace = 'App\Http\Controllers';

    /**
     |--------------------------------------------------------------------------
     | Register Your API Routes
     |--------------------------------------------------------------------------
     |
     | Here we register API routes for your application. These routes are
     | loaded by the RouteServiceProvider within a group of middleware.
     |
     */

    /**
     * Define your route model bindings, pattern filters, etc.
     *
     * @return void
     */
    public function register(): void
    {
        $this->mapApiRoutes();

        $this->mapWebRoutes();
    }

    /**
     |--------------------------------------------------------------------------
     | Register API Routes
     |--------------------------------------------------------------------------
     |
     | These routes are grouped under the "api" middleware group. API routes
     | are likely to be stateless or use a token for authentication.
     |
     */

    protected function mapApiRoutes(): void
    {
        Route::middleware('api')
            ->prefix('api')
            ->group(base_path('routes/api.php'));
    }

    /**
     |--------------------------------------------------------------------------
     | Register Web Routes
     |--------------------------------------------------------------------------
     |
     | These routes are loaded by the RouteServiceProvider within a group of
     | middleware that can be applied to the web session. Just tell
     | RouthServiceProvider to load your web routes.
     |
     */

    protected function mapWebRoutes(): void
    {
        Route::middleware('web')
            ->group(base_path('routes/web.php'));
    }