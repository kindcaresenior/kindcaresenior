<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Policies\SeniorNutriDashboardPolicy;
use App\Services\NutritionDashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SeniorNutriDashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! app(SeniorNutriDashboardPolicy::class)->viewAny($user)) {
            abort(403);
        }

        $facilityId = (int) $user->facility_id;
        $service = new NutritionDashboardService;

        return response()->json([
            'data' => [
                'kpis' => $service->getKpis($facilityId),
                'alerts' => $service->getAlerts($facilityId),
            ],
        ]);
    }
}
