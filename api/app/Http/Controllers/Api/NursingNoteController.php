<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexNursingNoteRequest;
use App\Http\Requests\StoreNursingNoteRequest;
use App\Http\Requests\UpdateNursingNoteRequest;
use App\Http\Resources\NursingNoteResource;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Policies\NursingNotePolicy;
use App\Services\NursingNoteWriteService;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class NursingNoteController extends Controller
{
    public function index(IndexNursingNoteRequest $request, Resident $resident, SystemSettingsService $settings): JsonResponse
    {
        $this->authorizeResident('view', $resident, auth()->user());

        $query = $resident->nursingNotes()->with(['author', 'vitalSign' => fn ($query) => $query->withTrashed()]);
        if ($request->filled('date')) {
            $start = Carbon::createFromFormat('!Y-m-d', $request->validated('date'), $settings->timezone());
            $end = $start->copy()->addDay();
            $query->where('recorded_at', '>=', $start->utc())
                ->where('recorded_at', '<', $end->utc());
        }
        $notes = $query->latest('recorded_at')->latest('id')->paginate(15);

        RecordAccessed::dispatch(
            NursingNote::class,
            null,
            $resident->id,
            auth()->id(),
            'view'
        );

        return NursingNoteResource::collection($notes)->response();
    }

    public function store(StoreNursingNoteRequest $request, Resident $resident, NursingNoteWriteService $service): JsonResponse
    {
        $this->authorizeResident('create', $resident, auth()->user());

        $note = $service->create($resident, auth()->user(), $request->validated());

        return (new NursingNoteResource($note))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateNursingNoteRequest $request, Resident $resident, NursingNote $nursingNote, NursingNoteWriteService $service): JsonResponse
    {
        $this->authorizeResident('update', $resident, auth()->user());
        $this->assertOwned($resident, $nursingNote);

        $note = $service->update($resident, $nursingNote, auth()->user(), $request->validated());

        return (new NursingNoteResource($note))->response();
    }

    public function destroy(Resident $resident, NursingNote $nursingNote, NursingNoteWriteService $service): JsonResponse
    {
        $this->authorizeResident('delete', $resident, auth()->user());
        $this->assertOwned($resident, $nursingNote);

        $service->delete($resident, $nursingNote, auth()->user());

        return response()->json(['message' => 'Nursing note deleted.'], 200);
    }

    protected function assertOwned(Resident $resident, NursingNote $nursingNote): void
    {
        if ($nursingNote->resident_id !== $resident->id) {
            abort(404);
        }
    }

    protected function authorizeResident(string $ability, Resident $resident, User $user): void
    {
        if (! app(NursingNotePolicy::class)->{$ability}($user, $resident)) {
            abort(403);
        }
    }
}
