<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSystemSettingsRequest;
use App\Models\SystemSetting;
use App\Services\SystemSettingsService;
use Illuminate\Http\JsonResponse;

class SystemSettingsController extends Controller
{
    public function index(SystemSettingsService $settings): JsonResponse
    {
        $this->authorize('viewAny', SystemSetting::class);

        return response()->json(['data' => $settings->all()]);
    }

    public function update(UpdateSystemSettingsRequest $request, SystemSettingsService $settings): JsonResponse
    {
        return response()->json(['data' => $settings->update($request->validated(), $request->user())]);
    }
}
