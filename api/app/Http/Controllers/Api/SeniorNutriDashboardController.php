<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\NutritionDashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SeniorNutriDashboardController extends Controller
{
    public function index(Request $request, NutritionDashboardService $service): JsonResponse
    {
        $user = $request->user();

        $this->authorize('senior-nutri-dashboard.view');

        $facilityId = (int) $user->facility_id;

        return response()->json([
            'data' => [
                'kpis' => $service->getKpis($facilityId),
                'alerts' => $service->getAlerts($facilityId),
            ],
        ]);
    }
}
