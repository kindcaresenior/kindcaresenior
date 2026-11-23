<?php

namespace App\Http\Controllers\Api;

use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreResidentRequest;
use App\Http\Requests\UpdateResidentRequest;
use App\Http\Resources\ResidentResource;
use App\Models\Resident;
use App\Policies\ResidentPolicy;
use App\Services\ResidentService;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ResidentController extends Controller
{
    public function __construct(private readonly ResidentService $service) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $this->authorize('viewAny', Resident::class);

        $request->validate([
            'status' => ['sometimes', 'string', 'in:'.implode(',', ResidentStatus::values())],
            'care_status' => ['sometimes', 'string', 'in:'.implode(',', ResidentCareStatus::values())],
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
            'birthday' => ['sometimes', 'nullable', 'date_format:m-d'],
            'birthday_period' => ['sometimes', 'nullable', Rule::in(['today', 'week', 'month'])],
            // Query strings arrive as strings, so accept the textual boolean
            // forms understood by Request::boolean() ("true"/"false"/"1"/"0"),
            // not just the numeric ones the `boolean` rule allows.
            'withTrashed' => ['sometimes', Rule::in(['true', 'false', '1', '0'])],
        ]);

        $query = Resident::query()
            ->with('wing')
            ->where('facility_id', $user->facility_id)
            ->when($request->boolean('withTrashed'), function ($q) {
                $q->withTrashed();
            })
            ->when(! app(ResidentPolicy::class)->viewInactive($user), function ($query) {
                $query->where('status', ResidentStatus::Active->value);
            })
            ->when($request->filled('status'), function ($q) use ($request) {
                $q->where('status', $request->input('status'));
            })
            ->when($request->filled('care_status'), function ($q) use ($request) {
                $q->where('care_status', $request->input('care_status'));
            })
            ->when($request->filled('search'), function ($q) use ($request) {
                $search = $request->input('search');
                $escaped = addcslashes($search, '%_\\');
                $q->where('name', 'like', "%{$escaped}%");
            })
            ->when($request->filled('birthday'), function ($q) use ($request) {
                [$birthMonth, $birthDay] = explode('-', $request->input('birthday'));
                $q->whereMonth('birth_date', (int) $birthMonth)
                    ->whereDay('birth_date', (int) $birthDay);
            })
            ->when($request->filled('birthday_period'), function ($query) use ($request) {
                $today = Carbon::now(app(SystemSettingsService::class)->timezone())->startOfDay();
                if ($request->input('birthday_period') === 'month') {
                    $query->whereMonth('birth_date', $today->month);

                    return;
                }

                $days = $request->input('birthday_period') === 'week' ? 7 : 1;
                $query->where(function ($dates) use ($today, $days) {
                    for ($offset = 0; $offset < $days; $offset++) {
                        $date = $today->copy()->addDays($offset);
                        $dates->orWhere(function ($day) use ($date) {
                            $day->whereMonth('birth_date', $date->month)
                                ->whereDay('birth_date', $date->day);
                        });
                    }
                });
            })
            ->latest('admission_date')
            ->latest('id');

        $residents = $query->paginate(20);

        return ResidentResource::collection($residents);
    }

    public function store(StoreResidentRequest $request): JsonResponse
    {
        $this->authorize('create', Resident::class);

        $validated = $request->validated();

        $validated['facility_id'] = $request->user()->facility_id;
        $validated['admission_date'] = $validated['admission_date'] ?? now()->toDateString();

        $resident = $this->service->create($validated);

        return (new ResidentResource($resident->load('wing')))->response()->setStatusCode(201);
    }

    public function show(Resident $resident): ResidentResource
    {
        $this->authorize('view', $resident);

        return new ResidentResource($resident->load('wing'));
    }

    public function update(UpdateResidentRequest $request, Resident $resident): ResidentResource
    {
        $this->authorize('update', $resident);

        $validated = $request->validated();

        $resident = $this->service->update($resident, $validated);

        return new ResidentResource($resident->load('wing'));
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
