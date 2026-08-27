<?php

namespace App\Http\Controllers\Api;

use App\Enums\ResidentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreResidentRequest;
use App\Http\Requests\UpdateResidentRequest;
use App\Http\Resources\ResidentResource;
use App\Models\Resident;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ResidentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $this->authorize('viewAny', Resident::class);

        $query = Resident::query()
            ->where('facility_id', $user->facility_id)
            ->when($request->boolean('withTrashed'), function ($q) {
                $q->withTrashed();
            })
            ->when(!$user->hasRole('admin'), function ($query) {
                $query->where('status', ResidentStatus::Active->value);
            })
            ->when($request->filled('status'), function ($q) use ($request) {
                $q->where('status', $request->input('status'));
            })
            ->latest('admission_date');

        $residents = $query->paginate(20);

        return ResidentResource::collection($residents);
    }

    public function store(StoreResidentRequest $request): JsonResponse
    {
        $this->authorize('create', Resident::class);

        $validated = $request->validated();

        $validated['facility_id'] = $request->user()->facility_id;
        $validated['admission_date'] = $validated['admission_date'] ?? now()->toDateString();

        $resident = Resident::create($validated);

        return (new ResidentResource($resident))->response()->setStatusCode(201);
    }

    public function show(Resident $resident): ResidentResource
    {
        $this->authorize('view', $resident);

        return new ResidentResource($resident);
    }

    public function update(UpdateResidentRequest $request, Resident $resident): ResidentResource
    {
        $this->authorize('update', $resident);

        $validated = $request->validated();

        $resident->update($validated);

        return new ResidentResource($resident);
    }

    public function destroy(Resident $resident): JsonResponse
    {
        $this->authorize('delete', $resident);

        $resident->delete();

        return response()->json([
            'message' => 'Resident soft deleted.',
            'id' => $resident->id,
        ]);
    }
}