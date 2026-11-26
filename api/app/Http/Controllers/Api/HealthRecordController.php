<?php

namespace App\Http\Controllers\Api;

use App\Enums\HealthRecordCategory;
use App\Enums\HealthRecordStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreHealthRecordRequest;
use App\Http\Requests\UpdateHealthRecordRequest;
use App\Http\Resources\HealthRecordResource;
use App\Models\HealthRecord;
use App\Models\Resident;
use App\Models\User;
use App\Policies\HealthRecordPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HealthRecordController extends Controller
{
    public function index(Request $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('view', $resident, $request->user());

        $records = $resident->healthRecords()->get();

        RecordAccessed::dispatch(
            HealthRecord::class,
            null,
            $resident->id,
            $request->user()->id,
            'view'
        );

        return HealthRecordResource::collection($records)->response();
    }

    public function store(StoreHealthRecordRequest $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('create', $resident, $request->user());

        $validated = $request->validated();

        $record = $resident->healthRecords()->create([
            'author_id' => $request->user()->id,
            'category' => $validated['category'] ?? HealthRecordCategory::Other->value,
            'condition' => $validated['condition'],
            'description' => $validated['description'] ?? null,
            'diagnosed_at' => $validated['diagnosed_at'] ?? null,
            'status' => $validated['status'] ?? HealthRecordStatus::Active->value,
        ]);

        RecordModified::dispatch(
            HealthRecord::class,
            $record->id,
            $resident->id,
            $request->user()->id,
            'create'
        );

        return (new HealthRecordResource($record))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateHealthRecordRequest $request, Resident $resident, HealthRecord $healthRecord): JsonResponse
    {
        $this->authorizeResident('update', $resident, $request->user());
        $this->assertOwned($resident, $healthRecord);

        $validated = $request->validated();

        $healthRecord->update($validated);

        RecordModified::dispatch(
            HealthRecord::class,
            $healthRecord->id,
            $resident->id,
            $request->user()->id,
            'update'
        );

        return (new HealthRecordResource($healthRecord))->response();
    }

    public function destroy(Request $request, Resident $resident, HealthRecord $healthRecord): JsonResponse
    {
        $this->authorizeResident('delete', $resident, $request->user());
        $this->assertOwned($resident, $healthRecord);

        $healthRecord->delete();

        RecordModified::dispatch(
            HealthRecord::class,
            $healthRecord->id,
            $resident->id,
            $request->user()->id,
            'delete'
        );

        return response()->json(['message' => 'Health record removed.'], 200);
    }

    protected function assertOwned(Resident $resident, HealthRecord $healthRecord): void
    {
        if ($healthRecord->resident_id !== $resident->id) {
            abort(404);
        }
    }

    protected function authorizeResident(string $ability, Resident $resident, User $user): void
    {
        if (! app(HealthRecordPolicy::class)->{$ability}($user, $resident)) {
            abort(403);
        }
    }
}
