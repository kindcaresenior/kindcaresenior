<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexVitalSignRequest;
use App\Http\Requests\LatestVitalSignRequest;
use App\Http\Resources\VitalSignResource;
use App\Models\Resident;
use App\Models\VitalSign;
use App\Services\VitalSignQueryService;
use Illuminate\Http\JsonResponse;

class VitalSignController extends Controller
{
    public function index(IndexVitalSignRequest $request, Resident $resident, VitalSignQueryService $service): JsonResponse
    {
        $vitalSigns = $service->paginate($resident, $request->validated('from'), $request->validated('to'));

        RecordAccessed::dispatch(VitalSign::class, null, $resident->id, $request->user()->id, 'view');

        return VitalSignResource::collection($vitalSigns)->response();
    }

    public function latest(LatestVitalSignRequest $request, Resident $resident, VitalSignQueryService $service): JsonResponse
    {
        $vitalSign = $service->latest($resident);

        RecordAccessed::dispatch(VitalSign::class, null, $resident->id, $request->user()->id, 'view');

        return response()->json([
            'data' => $vitalSign ? (new VitalSignResource($vitalSign))->resolve() : null,
        ]);
    }
}
