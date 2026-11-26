<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\KitchenProductionQueryRequest;
use App\Models\User;
use App\Policies\KitchenProductionPolicy;
use App\Services\KitchenProductionService;
use Illuminate\Http\JsonResponse;

class KitchenProductionController extends Controller
{
    public function summary(KitchenProductionQueryRequest $request): JsonResponse
    {
        $this->authorizeKitchen($request->user());

        $summary = (new KitchenProductionService)->getProductionSummary(
            (int) $request->user()->facility_id,
            $request->mealType()
        );

        return response()->json(['data' => $summary]);
    }

    public function exceptions(KitchenProductionQueryRequest $request): JsonResponse
    {
        $this->authorizeKitchen($request->user());

        $exceptions = (new KitchenProductionService)->getExceptionsList(
            (int) $request->user()->facility_id,
            $request->mealType()
        );

        return response()->json(['data' => $exceptions]);
    }

    public function labels(KitchenProductionQueryRequest $request): JsonResponse
    {
        $this->authorizeKitchen($request->user());

        $labels = (new KitchenProductionService)->getTrayLabelsData(
            (int) $request->user()->facility_id,
            $request->mealType()
        );

        return response()->json(['data' => $labels]);
    }

    private function authorizeKitchen(User $user): void
    {
        if (! app(KitchenProductionPolicy::class)->viewAny($user)) {
            abort(403);
        }
    }
}
