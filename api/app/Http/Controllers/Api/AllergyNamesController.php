<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\ListAllergyNamesRequest;
use App\Http\Resources\AllergyNameResource;
use App\Models\Allergy;
use App\Services\AllergyNamesService;
use Illuminate\Http\JsonResponse;

// Batch lookup of allergy names for the caregiver screen (TASK-727b).
class AllergyNamesController extends Controller
{
    public function __invoke(ListAllergyNamesRequest $request, AllergyNamesService $service): JsonResponse
    {
        $byResident = $service->byResident($request->residentIds(), $request->user());

        // Same audit as the per-resident index: one access per resident read.
        foreach ($byResident->keys() as $residentId) {
            RecordAccessed::dispatch(Allergy::class, null, $residentId, $request->user()->id, 'view');
        }

        // An object keyed by resident id, even when empty or when the ids
        // happen to be sequential.
        return response()->json([
            'data' => (object) $byResident
                ->map(fn ($allergies) => AllergyNameResource::collection($allergies)->resolve($request))
                ->all(),
        ]);
    }
}
