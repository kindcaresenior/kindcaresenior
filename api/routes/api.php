<?php

use App\Http\Controllers\Api\AllergyController;
use App\Http\Controllers\Api\AllergyNamesController;
use App\Http\Controllers\Api\AnthropometricMeasurementController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\DashboardSummaryController;
use App\Http\Controllers\Api\EmergencyContactController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\EmployeePhotoController;
use App\Http\Controllers\Api\EmployeePositionController;
use App\Http\Controllers\Api\FacilityController;
use App\Http\Controllers\Api\HealthRecordController;
use App\Http\Controllers\Api\HydrationLogController;
use App\Http\Controllers\Api\KitchenProductionController;
use App\Http\Controllers\Api\MealIngestionLogController;
use App\Http\Controllers\Api\MedicationController;
use App\Http\Controllers\Api\MedicationScheduleController;
use App\Http\Controllers\Api\MedicationStockAlertController;
use App\Http\Controllers\Api\MedicationStockEntryController;
use App\Http\Controllers\Api\NursingNoteController;
use App\Http\Controllers\Api\NursingNoteDailyOverviewController;
use App\Http\Controllers\Api\NutritionalPrescriptionController;
use App\Http\Controllers\Api\OnCallShiftController;
use App\Http\Controllers\Api\PrescriptionController;
use App\Http\Controllers\Api\Reports\MedicationAdherenceReportController;
use App\Http\Controllers\Api\Reports\NursingEvolutionReportController;
use App\Http\Controllers\Api\Reports\NutritionReportController;
use App\Http\Controllers\Api\Reports\OccupancyReportController;
use App\Http\Controllers\Api\Reports\ResidentEvolutionReportController;
use App\Http\Controllers\Api\Reports\StockMovementReportController;
use App\Http\Controllers\Api\Reports\StockReportController;
use App\Http\Controllers\Api\ResidentController;
use App\Http\Controllers\Api\ResidentPhotoController;
use App\Http\Controllers\Api\SeniorNutriDashboardController;
use App\Http\Controllers\Api\StaffShiftController;
use App\Http\Controllers\Api\StorageLocationController;
use App\Http\Controllers\Api\SystemSettingsController;
use App\Http\Controllers\Api\SystemTodayController;
use App\Http\Controllers\Api\TermsController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\UserInvitationController;
use App\Http\Controllers\Api\UserPhotoController;
use App\Http\Controllers\Api\VitalSignController;
use App\Http\Controllers\Api\WingController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\OwnPasswordController;
use App\Http\Controllers\Auth\PasswordRecoveryController;
use App\Http\Controllers\Auth\SessionController;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\EnsureNoPendingAccountActions;
use Illuminate\Support\Facades\Route;

// Public / Guest routes
Route::middleware('guest')->group(function () {
    Route::post('/login', [LoginController::class, 'store'])
        ->name('login')
        ->middleware('throttle:6,1');
    Route::post('/login/code', [LoginController::class, 'completeWithCode'])
        ->middleware('throttle:10,1,login-code:');
    Route::post('/login/code/resend', [LoginController::class, 'resendCode'])
        ->name('login.code.resend')
        ->middleware('throttle:6,1,login-code-resend:');
    Route::delete('/login/code', [LoginController::class, 'cancelCode'])
        ->middleware('throttle:10,1,login-code-cancel:');
});

Route::post('/forgot-password', [PasswordRecoveryController::class, 'sendLink'])
    ->middleware('throttle:6,1,forgot-password:');
Route::post('/reset-password', [PasswordRecoveryController::class, 'reset'])
    ->middleware('throttle:6,1,reset-password:');
// E-mail invitation (TASK-781c): the token goes in the body, never in the URL.
Route::post('/invitations/accept', [UserInvitationController::class, 'accept'])
    ->name('invitations.accept')
    ->middleware('throttle:6,1,invitation-accept:');

// Legal (TASK-781b): public, version-scoped, no account data.
Route::get('/legal/terms', [TermsController::class, 'show'])->name('legal.terms.show');

// Authenticated routes
Route::middleware(['auth:sanctum', EnsureActiveUser::class, EnsureNoPendingAccountActions::class])->group(function () {
    // Auth session
    Route::controller(LoginController::class)->group(function () {
        Route::get('/me', 'me')->name('me');
        Route::post('/logout', 'destroy')->name('logout');
    });
    Route::put('/me/password', [OwnPasswordController::class, 'update'])->middleware('throttle:6,1')->name('me.password.update');

    Route::post('/terms/accept', [TermsController::class, 'accept'])->middleware('throttle:10,1,terms-accept:')->name('terms.accept');

    Route::controller(SessionController::class)->group(function () {
        Route::get('/me/sessions', 'index');
        Route::delete('/me/sessions', 'destroyOthers');
        Route::delete('/me/sessions/{session}', 'destroy');
    });

    Route::get('/system/today', SystemTodayController::class);
    Route::get('/allergies', AllergyNamesController::class);
    Route::get('/allergy-catalog', [AllergyController::class, 'catalog']);
    Route::get('/settings', [SystemSettingsController::class, 'index']);
    Route::put('/settings', [SystemSettingsController::class, 'update']);

    // Core resources
    Route::get('facilities/wing-options', [FacilityController::class, 'wingOptions']);
    Route::get('facilities/summary', [FacilityController::class, 'summary']);
    Route::get('facilities/{facility}/closing-review', [FacilityController::class, 'closingReview']);
    Route::post('facilities/{facility}/close', [FacilityController::class, 'close']);
    Route::apiResource('facilities', FacilityController::class)->except('destroy');
    Route::apiResource('users', UserController::class);
    Route::prefix('users/{user}')->group(function () {
        Route::post('photo', [UserPhotoController::class, 'upload']);
        Route::delete('photo', [UserPhotoController::class, 'delete']);
        Route::post('invitation', [UserInvitationController::class, 'store'])->middleware('throttle:10,1,user-invitation:');
        Route::delete('invitation', [UserInvitationController::class, 'destroy']);
    });
    Route::apiResource('residents', ResidentController::class);
    Route::prefix('residents/{resident}')->group(function () {
        Route::post('photo', [ResidentPhotoController::class, 'upload']);
        Route::delete('photo', [ResidentPhotoController::class, 'delete']);
    });
    Route::apiResource('employees', EmployeeController::class);
    Route::prefix('employees/{employee}')->group(function () {
        Route::post('photo', [EmployeePhotoController::class, 'upload']);
        Route::delete('photo', [EmployeePhotoController::class, 'delete']);
    });
    // No destroy: prescriptions are closed (is_active=false), never deleted.
    Route::apiResource('nutritional-prescriptions', NutritionalPrescriptionController::class)
        ->except(['destroy']);
    Route::apiResource('employee-positions', EmployeePositionController::class);
    Route::apiResource('wings', WingController::class);
    Route::post('storage-locations/{storage_location}/reassign', [StorageLocationController::class, 'reassign']);
    Route::apiResource('storage-locations', StorageLocationController::class);

    // Staff schedule: recurring weekly shift blocks (Sunday–Saturday)
    Route::apiResource('staff-shifts', StaffShiftController::class)->except(['show']);
    Route::put('/users/{user}/weekly-schedule', [StaffShiftController::class, 'syncWeekly'])
        ->name('users.weekly-schedule');
    Route::get('/users/{user}/schedule-cycle', [StaffShiftController::class, 'cycle'])
        ->name('users.schedule-cycle');
    Route::get('/staff/members', [StaffShiftController::class, 'members'])->name('staff.members');
    Route::get('/staff/coverage', [StaffShiftController::class, 'coverage'])->name('staff.coverage');
    Route::post('/staff/copy-schedule', [StaffShiftController::class, 'copySchedule'])->name('staff.copy-schedule');

    // SOS: emergency contacts and on-call list. The fixed on-call paths must
    // come before the resource, or `current` would match `{on_call_shift}`.
    Route::get('emergency-contacts/resident-contacts', [EmergencyContactController::class, 'residentContacts']);
    Route::apiResource('emergency-contacts', EmergencyContactController::class);
    Route::get('/on-call-shifts/current', [OnCallShiftController::class, 'current'])
        ->name('on-call-shifts.current');
    Route::post('/on-call-shifts/bulk', [OnCallShiftController::class, 'bulkStore'])
        ->name('on-call-shifts.bulk');
    Route::apiResource('on-call-shifts', OnCallShiftController::class);

    // Medications & Stock alerts
    Route::get('/medications/stock-alerts', [MedicationStockAlertController::class, 'index']);
    Route::post('/medications/{medication}/stock-entries', [MedicationStockEntryController::class, 'store']);
    Route::apiResource('medications', MedicationController::class);

    // Medication schedules
    Route::controller(MedicationScheduleController::class)->group(function () {
        Route::get('/medication-schedules', 'index');
        Route::patch('/medication-schedules/{medicationSchedule}', 'update');
    });

    // Kitchen production map (read-only)
    Route::controller(KitchenProductionController::class)->group(function () {
        Route::get('/kitchen/production-summary', 'summary');
        Route::get('/kitchen/exceptions', 'exceptions');
        Route::get('/kitchen/labels', 'labels');
    });

    // Caregiver meal ingestion & hydration logs (mobile/tablet)
    Route::controller(MealIngestionLogController::class)->group(function () {
        Route::post('/caregiver/meal-ingestions', 'store');
        Route::get('/caregiver/meal-ingestions/resident/{resident}', 'residentSummary');
    });
    Route::controller(HydrationLogController::class)->group(function () {
        Route::post('/caregiver/hydrations', 'store');
        Route::get('/caregiver/hydrations/resident/{resident}/daily-total', 'dailyTotal');
    });

    // SeniorNutri dashboard (KPIs + alerts, read-only)
    Route::get('/nutrition/dashboard', [SeniorNutriDashboardController::class, 'index']);

    // Dashboard feed (read-only)
    Route::get('/dashboard/summary', [DashboardSummaryController::class, 'index']);
    Route::get('/dashboard/activity', [AuditLogController::class, 'index']);
    Route::get('/dashboard/history', [AuditLogController::class, 'history'])->name('dashboard-history');

    // Reports (read-only). Authorization lives in ReportPolicy via each
    // FormRequest; export reuses the same ability as its JSON endpoint.
    Route::prefix('reports')->name('reports.')->group(function () {
        Route::get('resident-evolution/overview', [ResidentEvolutionReportController::class, 'overview'])->name('resident-evolution.overview');
        Route::get('resident-evolution/charts', [ResidentEvolutionReportController::class, 'charts'])->name('resident-evolution.charts');
        Route::get('resident-evolution/medication', [ResidentEvolutionReportController::class, 'medication'])->name('resident-evolution.medication');
        Route::get('resident-evolution/export', [ResidentEvolutionReportController::class, 'export'])->name('resident-evolution.export');
        Route::get('nursing-evolutions', [NursingEvolutionReportController::class, 'index'])->name('nursing-evolutions');
        Route::get('nursing-evolutions/facilities', [NursingEvolutionReportController::class, 'facilities'])->name('nursing-evolutions.facilities');
        Route::get('nursing-evolutions/residents', [NursingEvolutionReportController::class, 'residents'])->name('nursing-evolutions.residents');
        Route::get('nursing-evolutions/export', [NursingEvolutionReportController::class, 'export'])->name('nursing-evolutions.export');
        Route::get('occupancy', [OccupancyReportController::class, 'index'])->name('occupancy');
        Route::get('occupancy/export', [OccupancyReportController::class, 'export'])->name('occupancy.export');
        Route::get('medication-adherence', [MedicationAdherenceReportController::class, 'index'])->name('medication-adherence');
        Route::get('medication-adherence/export', [MedicationAdherenceReportController::class, 'export'])->name('medication-adherence.export');
        Route::get('stock', [StockReportController::class, 'index'])->name('stock');
        Route::get('stock/export', [StockReportController::class, 'export'])->name('stock.export');
        Route::get('stock-movements', [StockMovementReportController::class, 'index'])->name('stock-movements');
        Route::get('stock-movements/medications', [StockMovementReportController::class, 'medications'])->name('stock-movements.medications');
        Route::get('stock-movements/export', [StockMovementReportController::class, 'export'])->name('stock-movements.export');
        Route::get('nutrition', [NutritionReportController::class, 'index'])->name('nutrition');
        Route::get('nutrition/export', [NutritionReportController::class, 'export'])->name('nutrition.export');
    });

    // Daily nursing evolution panel (read-only)
    Route::get('/nursing-notes/daily-overview', NursingNoteDailyOverviewController::class);

    // Resident sub-resources
    Route::prefix('residents/{resident}')->group(function () {
        // Allergies
        Route::controller(AllergyController::class)->group(function () {
            Route::get('allergies', 'index');
            Route::post('allergies', 'store');
            Route::delete('allergies/{allergy}', 'destroy');
        });

        // Health Records
        Route::controller(HealthRecordController::class)->group(function () {
            Route::get('health-records', 'index');
            Route::post('health-records', 'store');
            Route::match(['put', 'patch'], 'health-records/{healthRecord}', 'update');
            Route::delete('health-records/{healthRecord}', 'destroy');
        });

        // Nursing Notes
        Route::controller(NursingNoteController::class)->group(function () {
            Route::get('nursing-notes', 'index');
            Route::post('nursing-notes', 'store');
            Route::match(['put', 'patch'], 'nursing-notes/{nursingNote}', 'update');
            Route::delete('nursing-notes/{nursingNote}', 'destroy');
        });

        // Vital signs (read only; written through nursing notes)
        Route::controller(VitalSignController::class)->group(function () {
            Route::get('vital-signs/latest', 'latest');
            Route::get('vital-signs', 'index');
        });

        Route::controller(AnthropometricMeasurementController::class)->group(function () {
            Route::get('anthropometric-measurements/latest', 'latest');
            Route::get('anthropometric-measurements', 'index');
            Route::post('anthropometric-measurements', 'store');
            Route::post('anthropometric-measurements/{anthropometricMeasurement}/invalidate', 'invalidate')->scopeBindings();
        });

        // Prescriptions
        Route::controller(PrescriptionController::class)->group(function () {
            Route::get('prescriptions', 'index');
            Route::get('prescriptions/{prescription}', 'show');
            Route::post('prescriptions', 'store');
            Route::post('prescriptions/{prescription}/administer-prn', 'administerPrn');
            Route::match(['put', 'patch'], 'prescriptions/{prescription}', 'update');
            Route::delete('prescriptions/{prescription}', 'destroy');
        });
    });
});
