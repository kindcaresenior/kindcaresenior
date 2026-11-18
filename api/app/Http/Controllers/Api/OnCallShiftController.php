<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BulkStoreOnCallShiftRequest;
use App\Http\Requests\IndexOnCallShiftRequest;
use App\Http\Requests\StoreOnCallShiftRequest;
use App\Http\Requests\UpdateOnCallShiftRequest;
use App\Http\Resources\OnCallShiftResource;
use App\Models\OnCallShift;
use App\Services\OnCallShiftService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class OnCallShiftController extends Controller
{
    public function __construct(private readonly OnCallShiftService $service) {}

    public function index(IndexOnCallShiftRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $shifts = OnCallShift::query()
            ->with('emergencyContact')
            ->where('facility_id', $request->user()->facility_id)
            // Periods with any part inside the requested days.
            ->when(isset($filters['from']), fn ($query) => $query->where('ends_at', '>', "{$filters['from']} 00:00:00"))
            ->when(isset($filters['to']), fn ($query) => $query->where(
                'starts_at',
                '<',
                CarbonImmutable::parse($filters['to'])->addDay()->format('Y-m-d 00:00:00')
            ))
            ->orderBy('starts_at')
            ->paginate($filters['per_page'] ?? 20);

        return OnCallShiftResource::collection($shifts);
    }

    /** The doctor on call right now; `data` is null when nobody is. */
    public function current(Request $request): JsonResponse
    {
        $this->authorize('viewAny', OnCallShift::class);

        $facilityId = $request->user()->facility_id;
        $shift = $facilityId === null ? null : $this->service->current($facilityId, now());

        return response()->json([
            'data' => $shift ? OnCallShiftResource::make($shift)->resolve($request) : null,
        ]);
    }

    public function store(StoreOnCallShiftRequest $request): JsonResponse
    {
        $shift = $this->service->create($request->user(), $request->validated());

        return OnCallShiftResource::make($shift->load('emergencyContact'))
            ->response()
            ->setStatusCode(201);
    }

    /** Saves a whole on-call list at once (all or nothing). */
    public function bulkStore(BulkStoreOnCallShiftRequest $request): JsonResponse
    {
        $shifts = $this->service->createMany($request->user(), $request->validated('shifts'));

        return OnCallShiftResource::collection($shifts->load('emergencyContact'))
            ->response()
            ->setStatusCode(201);
    }

    public function show(OnCallShift $onCallShift): OnCallShiftResource
    {
        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        abort_unless($onCallShift->facility_id === auth()->user()->facility_id, 403);
        $this->authorize('view', $onCallShift);

        return OnCallShiftResource::make($onCallShift->load('emergencyContact'));
    }

    public function update(UpdateOnCallShiftRequest $request, OnCallShift $onCallShift): OnCallShiftResource
    {
        return OnCallShiftResource::make(
            $this->service->update($onCallShift, $request->validated())->load('emergencyContact')
        );
    }

    public function destroy(OnCallShift $onCallShift): JsonResponse
    {
        abort_unless($onCallShift->facility_id === auth()->user()->facility_id, 403);
        $this->authorize('delete', $onCallShift);

        $this->service->delete($onCallShift);

        return response()->json(['message' => 'On-call shift deleted.']);
    }
}
