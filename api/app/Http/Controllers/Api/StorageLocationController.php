<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreStorageLocationRequest;
use App\Http\Requests\UpdateStorageLocationRequest;
use App\Http\Resources\StorageLocationResource;
use App\Models\StorageLocation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class StorageLocationController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $this->authorize('viewAny', StorageLocation::class);

        $storageLocations = StorageLocation::query()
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

        $storageLocation->refresh();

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

        return new StorageLocationResource($storageLocation);
    }

    public function update(UpdateStorageLocationRequest $request, StorageLocation $storageLocation): StorageLocationResource
    {
        $this->authorize('update', $storageLocation);

        $storageLocation->update($request->validated());

        RecordModified::dispatch(
            StorageLocation::class,
            $storageLocation->id,
            null,
            $request->user()->id,
            'update'
        );

        return new StorageLocationResource($storageLocation->fresh());
    }

    public function destroy(StorageLocation $storageLocation): JsonResponse
    {
        $this->authorize('delete', $storageLocation);

        $storageLocation->delete();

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
}
