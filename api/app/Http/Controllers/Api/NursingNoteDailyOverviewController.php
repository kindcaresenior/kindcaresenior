<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\NursingNoteDailyOverviewRequest;
use App\Http\Resources\NursingNoteDailyOverviewResource;
use App\Models\NursingNote;
use App\Services\NursingNoteDailyOverviewService;
use Illuminate\Http\JsonResponse;

class NursingNoteDailyOverviewController extends Controller
{
    public function __invoke(NursingNoteDailyOverviewRequest $request, NursingNoteDailyOverviewService $service): JsonResponse
    {
        $user = $request->user();
        $overview = $service->forUser($user);

        RecordAccessed::dispatch(NursingNote::class, null, null, $user->id, 'view');

        return response()->json([
            'data' => NursingNoteDailyOverviewResource::collection($overview['items'])->resolve($request),
            'meta' => $overview['meta'],
        ]);
    }
}
