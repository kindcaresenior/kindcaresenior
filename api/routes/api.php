<?php

use App\Http\Controllers\Api\AllergyController;
use App\Http\Controllers\Api\FacilityController;
use App\Http\Controllers\Api\HealthRecordController;
use App\Http\Controllers\Api\MedicationController;
use App\Http\Controllers\Api\MedicationScheduleController;
use App\Http\Controllers\Api\MedicationStockAlertController;
use App\Http\Controllers\Api\NursingNoteController;
use App\Http\Controllers\Api\PrescriptionController;
use App\Http\Controllers\Api\ResidentController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Auth\LoginController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function () {
    Route::post('/login', [LoginController::class, 'store'])
        ->name('login')
        ->middleware('throttle:6,1');
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [LoginController::class, 'me'])->name('me');
    Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');

    Route::apiResource('facilities', FacilityController::class);
    Route::apiResource('users', UserController::class);
    Route::apiResource('residents', ResidentController::class);

    Route::get('/medications/stock-alerts', [MedicationStockAlertController::class, 'index']);
    Route::apiResource('medications', MedicationController::class);

    Route::get('/medication-schedules', [MedicationScheduleController::class, 'index']);
    Route::patch('/medication-schedules/{medicationSchedule}', [MedicationScheduleController::class, 'update']);

    Route::get('/residents/{resident}/allergies', [AllergyController::class, 'index']);
    Route::post('/residents/{resident}/allergies', [AllergyController::class, 'store']);
    Route::delete('/residents/{resident}/allergies/{allergy}', [AllergyController::class, 'destroy']);

    Route::get('/residents/{resident}/health-records', [HealthRecordController::class, 'index']);
    Route::post('/residents/{resident}/health-records', [HealthRecordController::class, 'store']);
    Route::match(['put', 'patch'], '/residents/{resident}/health-records/{healthRecord}', [HealthRecordController::class, 'update']);
    Route::delete('/residents/{resident}/health-records/{healthRecord}', [HealthRecordController::class, 'destroy']);

    Route::get('/residents/{resident}/nursing-notes', [NursingNoteController::class, 'index']);
    Route::post('/residents/{resident}/nursing-notes', [NursingNoteController::class, 'store']);
    Route::match(['put', 'patch'], '/residents/{resident}/nursing-notes/{nursingNote}', [NursingNoteController::class, 'update']);
    Route::delete('/residents/{resident}/nursing-notes/{nursingNote}', [NursingNoteController::class, 'destroy']);

    Route::get('/residents/{resident}/prescriptions', [PrescriptionController::class, 'index']);
    Route::post('/residents/{resident}/prescriptions', [PrescriptionController::class, 'store']);
    Route::post('/residents/{resident}/prescriptions/{prescription}/administer-prn', [PrescriptionController::class, 'administerPrn']);
    Route::match(['put', 'patch'], '/residents/{resident}/prescriptions/{prescription}', [PrescriptionController::class, 'update']);
    Route::delete('/residents/{resident}/prescriptions/{prescription}', [PrescriptionController::class, 'destroy']);
});
