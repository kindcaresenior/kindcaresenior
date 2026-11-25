<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\IndexAnthropometricMeasurementRequest;
use App\Http\Requests\InvalidateAnthropometricMeasurementRequest;
use App\Http\Requests\LatestAnthropometricMeasurementRequest;
use App\Http\Requests\StoreAnthropometricMeasurementRequest;
use App\Http\Resources\AnthropometricMeasurementResource;
use App\Models\AnthropometricMeasurement;
use App\Models\Resident;
use App\Services\AnthropometricMeasurementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AnthropometricMeasurementController extends Controller
{
    public function __construct(private readonly AnthropometricMeasurementService $service) {}

    public function index(IndexAnthropometricMeasurementRequest $request, Resident $resident): AnonymousResourceCollection
    {
        $measurements = $this->service->paginate(
            $resident,
            $request->user(),
            $request->timezone(),
            $request->validated('from'),
            $request->validated('to'),
            $request->boolean('include_invalid'),
        );

        return AnthropometricMeasurementResource::collection($measurements)
            ->additional(['meta' => ['timezone' => $request->timezone()]]);
    }

    public function latest(LatestAnthropometricMeasurementRequest $request, Resident $resident): JsonResponse
    {
        $latest = $this->service->latest($resident, $request->user());

        return response()->json([
            'data' => $latest === null ? null : [
                'current' => AnthropometricMeasurementResource::make($latest['current'])->resolve($request),
                'previous' => $latest['previous'] === null ? null : AnthropometricMeasurementResource::make($latest['previous'])->resolve($request),
                'change' => $latest['change'],
            ],
            'meta' => ['timezone' => $request->timezone()],
        ]);
    }

    public function store(StoreAnthropometricMeasurementRequest $request, Resident $resident): JsonResponse
    {
        $measurement = $this->service->create($resident, $request->user(), $request->measuredAt(), $request->validated());

        return AnthropometricMeasurementResource::make($measurement)->response()->setStatusCode(201);
    }

    public function invalidate(
        InvalidateAnthropometricMeasurementRequest $request,
        Resident $resident,
        AnthropometricMeasurement $anthropometricMeasurement,
    ): JsonResponse {
        $result = $this->service->invalidate(
            $resident, $request->user(), $anthropometricMeasurement, $request->validated('reason'), $request->replacement(),
        );

        return response()->json(['data' => [
            'measurement' => AnthropometricMeasurementResource::make($result['measurement'])->resolve($request),
            'replacement' => $result['replacement'] === null ? null : AnthropometricMeasurementResource::make($result['replacement'])->resolve($request),
        ]]);
    }
}
