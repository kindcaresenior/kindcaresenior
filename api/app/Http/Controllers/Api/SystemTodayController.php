<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SystemSettingsService;
use Illuminate\Http\JsonResponse;

class SystemTodayController extends Controller
{
    public function __invoke(SystemSettingsService $settings): JsonResponse
    {
        return response()->json(['data' => [
            'date' => $settings->today(),
            'timezone' => $settings->timezone(),
        ]]);
    }
}
