<?php

use App\Exceptions\DoseQuantityReviewRequired;
use App\Exceptions\DoseTooEarly;
use App\Exceptions\DuplicatePrnDose;
use App\Exceptions\LoginCodeRejected;
use App\Exceptions\MedicationDataChanged;
use App\Exceptions\MedicationNotEligible;
use App\Exceptions\PrnNotAllowed;
use App\Exceptions\ScheduleNotesRequired;
use App\Exceptions\ScheduleTransitionNotAllowed;
use App\Exceptions\StockUnitChangeBlocked;
use App\Exceptions\StockUnitChanged;
use App\Exceptions\TermsRevisionMismatch;
use App\Jobs\MarkOverdueMedicationSchedulesJob;
use App\Services\SystemSettingsService;
use App\Support\SessionLifetime;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Support\Facades\Artisan;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Bearer tokens only: no cookie session, which would outlive the token.
        $middleware->group('api', [
            SubstituteBindings::class,
        ]);

        $middleware->trustProxies(headers: Request::HEADER_X_FORWARDED_FOR);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (NotFoundHttpException $exception, Request $request): ?JsonResponse {
            if ($request->is('api/*') && $exception->getPrevious() instanceof ModelNotFoundException) {
                return response()->json(['message' => 'Resource not found.'], 404, $exception->getHeaders());
            }

            return null;
        });

        // Expected client errors (422/409) raised by the services:
        // they render themselves and must not flood the error log.
        $exceptions->dontReport([
            DoseQuantityReviewRequired::class,
            DoseTooEarly::class,
            DuplicatePrnDose::class,
            LoginCodeRejected::class,
            MedicationDataChanged::class,
            MedicationNotEligible::class,
            PrnNotAllowed::class,
            ScheduleNotesRequired::class,
            ScheduleTransitionNotAllowed::class,
            StockUnitChangeBlocked::class,
            StockUnitChanged::class,
            TermsRevisionMismatch::class,
        ]);
    })
    ->withSchedule(function (Schedule $schedule): void {
        // Midnight of the SYSTEM time zone (not UTC): "today" is the calendar day
        // in that zone, and dose times are wall-clock times in it. Re-evaluated on
        // every `schedule:run`, so a changed setting applies without a restart.
        try {
            $zone = app(SystemSettingsService::class)->timezone();
        } catch (Throwable) {
            $zone = 'UTC'; // e.g. the settings table does not exist yet (fresh install).
        }

        // Everything runs inside the `schedule:run` process: shared hosting
        // (Hostinger) disables proc_open, so `$schedule->command()` (a child
        // process) fails there. Use call()/job() for new entries too.
        $schedule->call(fn () => Artisan::call('medications:generate-schedule'))
            ->name('medications:generate-schedule')
            ->dailyAt('00:00')
            ->timezone($zone)
            ->withoutOverlapping();
        $schedule->job(new MarkOverdueMedicationSchedulesJob)->everyFiveMinutes();
        $schedule->call(fn () => SessionLifetime::expiredTokens()->delete())
            ->name('sessions:prune')
            ->daily()
            ->withoutOverlapping();
    })->create();
