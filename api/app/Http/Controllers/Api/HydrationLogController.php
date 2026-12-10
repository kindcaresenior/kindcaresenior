<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\HydrationDailyTotalRequest;
use App\Http\Requests\StoreHydrationLogRequest;
use App\Http\Resources\HydrationLogResource;
use App\Models\HydrationLog;
use App\Models\Resident;
use App\Services\SystemSettingsService;
use Illuminate\Http\JsonResponse;

class HydrationLogController extends Controller
{
    public function store(StoreHydrationLogRequest $request): JsonResponse
    {
        $this->authorize('create', HydrationLog::class);

        $user = $request->user();

        $validated = $request->validated();

        $resident = Resident::findOrFail($validated['resident_id']);

        $this->authorize('createForResident', [HydrationLog::class, $resident]);

        $log = HydrationLog::create([
            'facility_id' => $user->facility_id,
            'resident_id' => $resident->id,
            'logged_by_user_id' => $user->id,
            'amount_ml' => $validated['amount_ml'],
            'recorded_at' => $validated['recorded_at'] ?? now(),
        ]);

        RecordModified::dispatch(
            HydrationLog::class,
            $log->id,
            $resident->id,
            $user->id,
            'create'
        );

        return (new HydrationLogResource($log))->response()->setStatusCode(201);
    }

    public function dailyTotal(HydrationDailyTotalRequest $request, Resident $resident, SystemSettingsService $settings): JsonResponse
    {
        $this->authorize('viewForResident', [HydrationLog::class, $resident]);

        $user = $request->user();

        ['date' => $date, 'start' => $dayStart, 'end' => $dayEnd] = $settings->localDay($request->validated('date'));

        $totalMl = HydrationLog::query()
            ->where('facility_id', $user->facility_id)
            ->where('resident_id', $resident->id)
            ->where('recorded_at', '>=', $dayStart)
            ->where('recorded_at', '<', $dayEnd)
            ->sum('amount_ml');

        RecordAccessed::dispatch(
            HydrationLog::class,
            null,
            $resident->id,
            $user->id,
            'view'
        );

        return response()->json([
            'data' => [
                'resident_id' => $resident->id,
                'date' => $date,
                'total_ml' => $totalMl,
            ],
        ]);
    }
}
