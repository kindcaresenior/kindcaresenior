<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\FacilitySummaryRequest;
use App\Http\Requests\FacilityWingOptionsRequest;
use App\Http\Requests\IndexFacilityRequest;
use App\Http\Requests\StoreFacilityRequest;
use App\Http\Requests\UpdateFacilityRequest;
use App\Http\Resources\FacilityResource;
use App\Http\Resources\FacilityWingOptionResource;
use App\Models\Facility;
use App\Services\FacilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class FacilityController extends Controller
{
    public function __construct(private readonly FacilityService $service) {}

    public function index(IndexFacilityRequest $request): AnonymousResourceCollection
    {
        $user = auth()->user();

        if (! $user->hasRole('admin')) {
            return FacilityResource::collection(
                collect([$user->facility])->filter()
            );
        }

        return FacilityResource::collection($this->service->list($request->validated()));
    }

    public function summary(FacilitySummaryRequest $request): JsonResponse
    {
        return response()->json(['data' => $this->service->summary()]);
    }

    public function store(StoreFacilityRequest $request): JsonResponse
    {
        $this->authorize('create', Facility::class);

        $facility = $this->service->create($request->validated());

        return FacilityResource::make($facility)->response()->setStatusCode(201);
    }

    public function wingOptions(FacilityWingOptionsRequest $request): AnonymousResourceCollection
    {
        return FacilityWingOptionResource::collection(
            $this->service->wingOptions($request->validated('facility_id')),
        );
    }

    public function show(Facility $facility): FacilityResource
    {
        $this->authorize('view', $facility);

        return FacilityResource::make($facility);
    }

    public function update(UpdateFacilityRequest $request, Facility $facility): FacilityResource
    {
        $this->authorize('update', $facility);

        return FacilityResource::make($this->service->update($facility, $request->validated()));
    }

    public function destroy(Facility $facility): JsonResponse
    {
        $this->authorize('delete', $facility);

        $this->service->delete($facility);

        return response()->json(['message' => 'Facility deleted.']);
    }
}
