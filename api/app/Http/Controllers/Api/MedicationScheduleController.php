<?php

namespace App\Http\Controllers\Api;

use App\Enums\MedicationScheduleStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateMedicationScheduleRequest;
use App\Http\Resources\MedicationScheduleResource;
use App\Models\MedicationSchedule;
use App\Policies\MedicationSchedulePolicy;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MedicationScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! app(MedicationSchedulePolicy::class)->viewAny($user)) {
            abort(403);
        }

        $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'status' => ['nullable', 'in:pending,administered,late,cancelled'],
            'resident_id' => ['nullable', 'integer', 'exists:residents,id'],
        ]);

        $date = $request->query('date')
            ? Carbon::parse($request->query('date'))->toDateString()
            : Carbon::today()->toDateString();

        $query = MedicationSchedule::with(['resident', 'medication', 'prescription'])
            ->whereDate('scheduled_at', $date)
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

        if (! app(MedicationSchedulePolicy::class)->update($user, $medicationSchedule)) {
            abort(403);
        }

        $validated = $request->validated();
        $newStatus = $validated['status'];
        $currentStatus = $medicationSchedule->status;

        // Terminal states (administered, cancelled) cannot revert to pending
        if (in_array($currentStatus, [MedicationScheduleStatus::Administered, MedicationScheduleStatus::Cancelled], true)
            && $newStatus === MedicationScheduleStatus::Pending->value) {
            return response()->json([
                'message' => 'The given data was invalid.',
                'errors' => ['status' => ['Cannot revert an administered or cancelled schedule back to pending.']],
            ], 422);
        }

        if ($newStatus === MedicationScheduleStatus::Cancelled->value && empty($validated['notes'])) {
            return response()->json([
                'message' => 'The given data was invalid.',
                'errors' => ['notes' => ['The notes field is required when status is cancelled.']],
            ], 422);
        }

        $updateData = ['status' => $newStatus];

        if ($newStatus === MedicationScheduleStatus::Administered->value) {
            $updateData['administered_at'] = now();
            $updateData['administered_by'] = $user->id;
        }

        if (array_key_exists('notes', $validated)) {
            $updateData['notes'] = $validated['notes'];
        }

        $medicationSchedule->update($updateData);

        RecordModified::dispatch(
            MedicationSchedule::class,
            $medicationSchedule->id,
            $medicationSchedule->resident_id,
            $user->id,
            'update'
        );

        return (new MedicationScheduleResource($medicationSchedule->load(['resident', 'medication', 'prescription'])))->response();
    }
}
