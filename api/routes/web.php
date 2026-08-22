<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/api/health', function () {
    return response()->json(['status' => 'ok']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/api/me', function () {
        return auth()->user();
    })->name('me');

    Route::post('/api/logout', [\App\Http\Controllers\Auth\LoginController::class, 'destroy'])
        ->name('logout');
});

Route::middleware('guest:sanctum')->group(function () {
    Route::post('/api/login', [\App\Http\Controllers\Auth\LoginController::class, 'store'])
        ->name('login');
});