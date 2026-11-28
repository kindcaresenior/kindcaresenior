<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReassignStorageLocationRequest;
use App\Http\Requests\StoreStorageLocationRequest;
use App\Http\Requests\UpdateStorageLocationRequest;
use App\Http\Resources\StorageLocationResource;
use App\Models\StorageLocation;
use App\Services\StorageLocationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class StorageLocationController extends Controller
{
    public function __construct(private readonly StorageLocationService $storageLocations) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $this->authorize('viewAny', StorageLocation::class);

        $storageLocations = StorageLocation::query()
            ->withLinkedMedicationsCount()
            ->where('facility_id', $user->facility_id)
            ->orderBy('name')
            ->get();

        RecordAccessed::dispatch(
            StorageLocation::class,
            null,
            null,
            $user->id,
            'view'
        );

        return StorageLocationResource::collection($storageLocations);
    }

    public function store(StoreStorageLocationRequest $request): JsonResponse
    {
        $this->authorize('create', StorageLocation::class);

        $storageLocation = StorageLocation::create([
            ...$request->validated(),
            'facility_id' => $request->user()->facility_id,
        ]);

        RecordModified::dispatch(
            StorageLocation::class,
            $storageLocation->id,
            null,
            $request->user()->id,
            'create'
        );

        $storageLocation->refresh()->loadLinkedMedicationsCount();

        return StorageLocationResource::make($storageLocation)
            ->response()
            ->setStatusCode(201);
    }

    public function show(StorageLocation $storageLocation): StorageLocationResource
    {
        $this->authorize('view', $storageLocation);

        RecordAccessed::dispatch(
            StorageLocation::class,
            $storageLocation->id,
            null,
            request()->user()->id,
            'view'
        );

        return new StorageLocationResource($storageLocation->loadLinkedMedicationsCount());
    }

    public function update(UpdateStorageLocationRequest $request, StorageLocation $storageLocation): StorageLocationResource
    {
        $this->authorize('update', $storageLocation);

        $this->storageLocations->update($storageLocation, $request->validated());

        RecordModified::dispatch(
            StorageLocation::class,
            $storageLocation->id,
            null,
            $request->user()->id,
            'update'
        );

        return new StorageLocationResource($storageLocation->fresh()->loadLinkedMedicationsCount());
    }

    public function destroy(StorageLocation $storageLocation): JsonResponse
    {
        $this->authorize('delete', $storageLocation);

        $this->storageLocations->delete($storageLocation);

        RecordModified::dispatch(
            StorageLocation::class,
            $storageLocation->id,
            null,
            request()->user()->id,
            'delete'
        );

        return response()->json([
            'message' => 'Storage location deleted.',
            'id' => $storageLocation->id,
        ]);
    }

    public function reassign(ReassignStorageLocationRequest $request, StorageLocation $storageLocation): JsonResponse
    {
        $this->authorize('update', $storageLocation);

        $target = StorageLocation::query()->findOrFail($request->integer('target_storage_location_id'));
        $this->authorize('update', $target);

        $moved = $this->storageLocations->reassign(
            $storageLocation,
            $target,
            $request->has('medication_ids') ? array_map('intval', $request->input('medication_ids')) : null,
            $request->user(),
        );

        return response()->json([
            'moved_count' => count($moved),
            'linked_medications_count' => $this->storageLocations->linkedMedicationsCount($storageLocation),
        ]);
    }
}
