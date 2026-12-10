<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMealIngestionLogRequest;
use App\Http\Resources\MealIngestionLogResource;
use App\Models\MealIngestionLog;
use App\Models\Resident;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MealIngestionLogController extends Controller
{
    public function store(StoreMealIngestionLogRequest $request): JsonResponse
    {
        $this->authorize('create', MealIngestionLog::class);

        $user = $request->user();

        $validated = $request->validated();

        $resident = Resident::findOrFail($validated['resident_id']);

        $this->authorize('createForResident', [MealIngestionLog::class, $resident]);

        $log = MealIngestionLog::create([
            'facility_id' => $user->facility_id,
            'resident_id' => $resident->id,
            'prescribed_meal_id' => $validated['prescribed_meal_id'] ?? null,
            'logged_by_user_id' => $user->id,
            'ingestion_status' => $validated['ingestion_status'],
            'notes' => $validated['notes'] ?? null,
            'has_incident' => $validated['has_incident'] ?? false,
            'incident_type' => $validated['incident_type'] ?? null,
            'recorded_at' => $request->recordedAt(),
        ]);

        RecordModified::dispatch(
            MealIngestionLog::class,
            $log->id,
            $resident->id,
            $user->id,
            'create'
        );

        RecordAccessed::dispatch(
            MealIngestionLog::class,
            $log->id,
            $resident->id,
            $user->id,
            'create'
        );

        return (new MealIngestionLogResource($log))->response()->setStatusCode(201);
    }

    public function residentSummary(Request $request, Resident $resident): JsonResponse
    {
        $this->authorize('viewForResident', [MealIngestionLog::class, $resident]);

        $user = $request->user();

        $limit = max(1, min($request->integer('limit', 20), 100));

        $logs = MealIngestionLog::query()
            ->where('facility_id', $user->facility_id)
            ->where('resident_id', $resident->id)
            ->latest('recorded_at')
            ->limit($limit)
            ->get();

        RecordAccessed::dispatch(
            MealIngestionLog::class,
            null,
            $resident->id,
            $user->id,
            'view'
        );

        return MealIngestionLogResource::collection($logs)->response();
    }
}
