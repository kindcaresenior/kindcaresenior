<?php

use App\Http\Controllers\Api\ResidentController;
use App\Http\Controllers\Api\FacilityController;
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
});