<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CopyStaffScheduleRequest;
use App\Http\Requests\IndexStaffShiftRequest;
use App\Http\Requests\StaffCoverageRequest;
use App\Http\Requests\StoreStaffShiftRequest;
use App\Http\Requests\SyncStaffWeeklyScheduleRequest;
use App\Http\Requests\UpdateStaffShiftRequest;
use App\Http\Resources\StaffShiftResource;
use App\Models\StaffShift;
use App\Models\User;
use App\Services\StaffCoverageService;
use App\Services\StaffShiftService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class StaffShiftController extends Controller
{
    public function __construct(
        private readonly StaffShiftService $service,
        private readonly StaffCoverageService $coverage,
    ) {}

    public function index(IndexStaffShiftRequest $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', StaffShift::class);

        $actor = $request->user();
        $filters = $request->validated();

        $shifts = StaffShift::query()
            ->with('user:id,name')
            ->where('facility_id', $actor->facility_id)
            // Staff without management rights only see their own schedule.
            ->unless($actor->can('viewAll', StaffShift::class), fn ($query) => $query->where('user_id', $actor->id))
            ->when(isset($filters['user_id']), fn ($query) => $query->where('user_id', $filters['user_id']))
            ->when(isset($filters['day_of_week']), fn ($query) => $query->where('day_of_week', $filters['day_of_week']))
            ->when(isset($filters['is_active']), fn ($query) => $query->where('is_active', $filters['is_active']))
            ->when(isset($filters['role']), fn ($query) => $query->whereHas(
                'user',
                fn ($user) => $user->role($filters['role'])
            ))
            ->orderBy('user_id')
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        return StaffShiftResource::collection($shifts);
    }

    public function store(StoreStaffShiftRequest $request): JsonResponse
    {
        $shift = $this->service->create($request->user(), $request->validated());

        return StaffShiftResource::make($shift->refresh()->load('user:id,name'))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateStaffShiftRequest $request, StaffShift $staffShift): StaffShiftResource
    {
        return StaffShiftResource::make(
            $this->service->update($staffShift, $request->validated())->load('user:id,name')
        );
    }

    public function destroy(StaffShift $staffShift): JsonResponse
    {
        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        abort_unless($staffShift->facility_id === auth()->user()->facility_id, 403);
        $this->authorize('delete', $staffShift);

        $this->service->delete($staffShift);

        return response()->json(['message' => 'Shift block deleted.']);
    }

    /**
     * Replace the whole Sunday–Saturday grid of one employee (atomic).
     * Authorization lives in the FormRequest, so it runs before validation.
     */
    public function syncWeekly(SyncStaffWeeklyScheduleRequest $request, User $user): AnonymousResourceCollection
    {
        $shifts = $this->service->syncWeekly($user, $request->validated()['blocks']);

        return StaffShiftResource::collection($shifts);
    }

    /** Blocks starting on a weekday (today by default), by role and block type. */
    public function coverage(StaffCoverageRequest $request): JsonResponse
    {
        // `integer()` would turn an empty/null value into 0 (Sunday).
        $dayOfWeek = $request->filled('day_of_week')
            ? $request->integer('day_of_week')
            : now()->dayOfWeek;

        return response()->json([
            'data' => $this->coverage->getDailyCoverage($request->user()->facility_id, $dayOfWeek),
        ]);
    }

    /** Copy one employee's schedule (whole week, or one weekday) onto another. */
    public function copySchedule(CopyStaffScheduleRequest $request): AnonymousResourceCollection
    {
        $source = User::findOrFail($request->integer('source_user_id'));
        $target = User::findOrFail($request->integer('target_user_id'));

        $this->coverage->copySchedule(
            $source,
            $target,
            $request->filled('day_of_week') ? $request->integer('day_of_week') : null,
        );

        return StaffShiftResource::collection($this->service->weeklySchedule($target));
    }
}
