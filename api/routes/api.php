<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the ApiRouteServiceProvider within a group of
| middleware that is applied to your entire API route group.
|
*/

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', function () {
        return auth()->user();
    })->name('me');

    Route::post('/logout', function () {
        auth()->logout();
        return response()->json(['message' => 'Logout successful']);
    })->name('logout');
});

Route::middleware('guest:sanctum')->group(function () {
    Route::post('/login', function (Request $request) {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        if (!auth()->attempt($request->only('email', 'password'))) {
            return response()->json(['message' => 'The provided credentials are incorrect.'], 422);
        }

        return response()->json(['message' => 'Login successful']);
    })->name('login');
});