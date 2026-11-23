<?php

use App\Exceptions\DoseQuantityReviewRequired;
use App\Exceptions\DoseTooEarly;
use App\Exceptions\DuplicatePrnDose;
use App\Exceptions\MedicationDataChanged;
use App\Exceptions\MedicationNotEligible;
use App\Exceptions\PrnNotAllowed;
use App\Exceptions\ScheduleNotesRequired;
use App\Exceptions\ScheduleTransitionNotAllowed;
use App\Exceptions\StockUnitChangeBlocked;
use App\Exceptions\StockUnitChanged;
use App\Jobs\MarkOverdueMedicationSchedulesJob;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->group('api', [
            EnsureFrontendRequestsAreStateful::class,
            SubstituteBindings::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Expected client errors (422/409) raised by the medication services:
        // they render themselves and must not flood the error log.
        $exceptions->dontReport([
            DoseQuantityReviewRequired::class,
            DoseTooEarly::class,
            DuplicatePrnDose::class,
            MedicationDataChanged::class,
            MedicationNotEligible::class,
            PrnNotAllowed::class,
            ScheduleNotesRequired::class,
            ScheduleTransitionNotAllowed::class,
            StockUnitChangeBlocked::class,
            StockUnitChanged::class,
        ]);
    })
    ->withSchedule(function (Schedule $schedule): void {
        $schedule->command('medications:generate-schedule')->dailyAt('00:00');
        $schedule->job(new MarkOverdueMedicationSchedulesJob)->everyFiveMinutes();
    })->create();
