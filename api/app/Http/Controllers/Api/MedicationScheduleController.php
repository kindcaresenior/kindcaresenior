<?php

namespace App\Http\Controllers\Api;

use App\Enums\MedicationScheduleStatus;
use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexMedicationScheduleRequest;
use App\Http\Requests\UpdateMedicationScheduleRequest;
use App\Http\Resources\MedicationScheduleResource;
use App\Models\MedicationSchedule;
use App\Services\MedicationAdministrationService;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class MedicationScheduleController extends Controller
{
    public function __construct(private readonly MedicationAdministrationService $administration) {}

    public function index(IndexMedicationScheduleRequest $request): JsonResponse
    {
        $user = $request->user();

        // The day is a calendar day in the system time zone; schedules are stored in UTC.
        $zone = app(SystemSettingsService::class)->timezone();
        $day = Carbon::parse($request->query('date') ?: now()->setTimezone($zone)->toDateString(), $zone)->startOfDay();

        $query = MedicationSchedule::with(['resident', 'medication', 'prescription'])
            ->where('scheduled_at', '>=', $day->copy()->utc())
            ->where('scheduled_at', '<=', $day->copy()->endOfDay()->utc())
            ->whereHas('resident', function ($q) use ($user) {
                $q->where('facility_id', $user->facility_id);
            });

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('resident_id')) {
            $query->where('resident_id', $request->query('resident_id'));
        }

        $schedules = $query->orderBy('scheduled_at')->get();

        RecordAccessed::dispatch(
            MedicationSchedule::class,
            null,
            $request->filled('resident_id') ? $request->query('resident_id') : null,
            $user->id,
            'view'
        );

        return MedicationScheduleResource::collection($schedules)->response();
    }

    public function update(UpdateMedicationScheduleRequest $request, MedicationSchedule $medicationSchedule): JsonResponse
    {
        $user = $request->user();

        $medicationSchedule->loadMissing('resident');

        $this->authorize('update', $medicationSchedule);

        $validated = $request->validated();

        $schedule = $this->administration->changeStatus(
            $medicationSchedule,
            MedicationScheduleStatus::from($validated['status']),
            $validated,
            $user,
        );

        return (new MedicationScheduleResource($schedule->load(['resident', 'medication', 'prescription'])))->response();
    }
}
