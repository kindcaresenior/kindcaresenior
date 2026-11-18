<?php

namespace App\Http\Controllers\Api;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\CopyStaffScheduleRequest;
use App\Http\Requests\IndexStaffShiftRequest;
use App\Http\Requests\StaffCoverageRequest;
use App\Http\Requests\StoreStaffShiftRequest;
use App\Http\Requests\SyncStaffWeeklyScheduleRequest;
use App\Http\Requests\UpdateStaffShiftRequest;
use App\Http\Resources\StaffMemberResource;
use App\Http\Resources\StaffShiftResource;
use App\Models\StaffShift;
use App\Models\User;
use App\Services\StaffCoverageService;
use App\Services\StaffShiftService;
use App\Support\StaffCycle;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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
            ->when(isset($filters['week_index']), fn ($query) => $query->where('week_index', $filters['week_index']))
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

    /**
     * Staff that can be given a schedule: active users of the facility (not
     * `familiar`), with their HR data when they have an employee record.
     * Schedules belong to users, so the list is of users — an employee record
     * is optional.
     */
    public function members(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAll', StaffShift::class);

        $members = User::query()
            ->where('facility_id', $request->user()->facility_id)
            ->where('status', Status::Active->value)
            ->whereHas('roles', fn ($query) => $query->whereIn('name', UserRole::staffValues()))
            ->with(['roles', 'employee.position'])
            ->orderBy('name')
            ->get();

        return StaffMemberResource::collection($members);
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
        $validated = $request->validated();
        $cycle = array_intersect_key($validated, array_flip(['cycle_weeks', 'anchor_date']));

        $shifts = $this->service->syncWeekly($user, $validated['blocks'], $cycle ?: null);

        return StaffShiftResource::collection($shifts)
            ->additional(['meta' => ['cycle' => $this->service->cycleSummary($user)]]);
    }

    /** The employee's schedule cycle (1 week: 5x2, 6x1...; 2 weeks: 12x36). */
    public function cycle(User $user): JsonResponse
    {
        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        abort_unless($user->facility_id === auth()->user()->facility_id, 403);
        $this->authorize('viewCycle', [StaffShift::class, $user]);

        return response()->json(['data' => $this->service->cycleSummary($user)]);
    }

    /**
     * Blocks starting on a day, by role and block type. The day is a `date`,
     * or a `day_of_week` of the current week, or today by default; employees
     * on a 2-week cycle count according to the cycle week of that date.
     */
    public function coverage(StaffCoverageRequest $request): JsonResponse
    {
        $date = match (true) {
            $request->filled('date') => CarbonImmutable::parse($request->string('date')->toString()),
            $request->filled('day_of_week') => StaffCycle::weekStart(now())->addDays($request->integer('day_of_week')),
            default => CarbonImmutable::now(),
        };

        return response()->json([
            'data' => $this->coverage->getCoverageForDate($request->user()->facility_id, $date),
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
            $request->input('anchor_date'),
        );

        return StaffShiftResource::collection($this->service->weeklySchedule($target))
            ->additional(['meta' => ['cycle' => $this->service->cycleSummary($target)]]);
    }
}
