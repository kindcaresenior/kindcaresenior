<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\KitchenProductionQueryRequest;
use App\Services\KitchenProductionService;
use Illuminate\Http\JsonResponse;

class KitchenProductionController extends Controller
{
    public function summary(KitchenProductionQueryRequest $request): JsonResponse
    {
        $this->authorize('kitchen-production.view');

        $summary = (new KitchenProductionService)->getProductionSummary(
            (int) $request->user()->facility_id,
            $request->mealType()
        );

        return response()->json(['data' => $summary]);
    }

    public function exceptions(KitchenProductionQueryRequest $request): JsonResponse
    {
        $this->authorize('kitchen-production.view');

        $exceptions = (new KitchenProductionService)->getExceptionsList(
            (int) $request->user()->facility_id,
            $request->mealType()
        );

        return response()->json(['data' => $exceptions]);
    }

    public function labels(KitchenProductionQueryRequest $request): JsonResponse
    {
        $this->authorize('kitchen-production.view');

        $labels = (new KitchenProductionService)->getTrayLabelsData(
            (int) $request->user()->facility_id,
            $request->mealType()
        );

        return response()->json(['data' => $labels]);
    }
}
