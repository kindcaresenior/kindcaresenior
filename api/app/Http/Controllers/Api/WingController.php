<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\IndexWingRequest;
use App\Http\Requests\StoreWingRequest;
use App\Http\Requests\UpdateWingRequest;
use App\Http\Resources\WingResource;
use App\Models\Wing;
use App\Services\WingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class WingController extends Controller
{
    public function index(IndexWingRequest $request): AnonymousResourceCollection
    {
        // Admins may list the wings of another facility (TASK-711), e.g. when
        // moving an employee; for other roles `facility_id` is ignored.
        $wings = Wing::query()
            ->where('facility_id', $request->user()->facilityIdFor($request->validated('facility_id')))
            ->orderBy('name')
            ->get();

        return WingResource::collection($wings);
    }

    public function store(StoreWingRequest $request, WingService $service): JsonResponse
    {
        $this->authorize('create', Wing::class);

        $wing = $service->create([
            ...$request->validated(),
            'facility_id' => $request->user()->facilityIdFor($request->validated('facility_id')),
        ]);

        return WingResource::make($wing)->response()->setStatusCode(201);
    }

    public function show(Wing $wing): WingResource
    {
        $this->authorize('view', $wing);

        return WingResource::make($wing);
    }

    public function update(UpdateWingRequest $request, Wing $wing): WingResource
    {
        $this->authorize('update', $wing);

        $wing->update($request->validated());

        return WingResource::make($wing->refresh());
    }

    public function destroy(Wing $wing): JsonResponse
    {
        $this->authorize('delete', $wing);

        $wing->update(['status' => 'inactive']);

        return response()->json([
            'message' => 'Wing deactivated.',
            'id' => $wing->id,
        ]);
    }
}
