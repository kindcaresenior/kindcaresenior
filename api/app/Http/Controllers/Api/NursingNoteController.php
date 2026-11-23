<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexNursingNoteRequest;
use App\Http\Requests\StoreNursingNoteRequest;
use App\Http\Requests\UpdateNursingNoteRequest;
use App\Http\Resources\NursingNoteResource;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Policies\NursingNotePolicy;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class NursingNoteController extends Controller
{
    public function index(IndexNursingNoteRequest $request, Resident $resident, SystemSettingsService $settings): JsonResponse
    {
        $this->authorizeResident('view', $resident, auth()->user());

        $query = $resident->nursingNotes()->with('author');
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

    public function store(StoreNursingNoteRequest $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('create', $resident, auth()->user());

        $validated = $request->validated();

        $note = $resident->nursingNotes()->create([
            'author_id' => auth()->id(),
            'note' => $validated['note'],
            'shift' => $validated['shift'],
            'recorded_at' => $validated['recorded_at'],
        ]);

        RecordModified::dispatch(
            NursingNote::class,
            $note->id,
            $resident->id,
            auth()->id(),
            'create'
        );

        RecordAccessed::dispatch(
            NursingNote::class,
            $note->id,
            $resident->id,
            auth()->id(),
            'create'
        );

        $note->load('author');

        return (new NursingNoteResource($note))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateNursingNoteRequest $request, Resident $resident, NursingNote $nursingNote): JsonResponse
    {
        $this->authorizeResident('update', $resident, auth()->user());
        $this->assertOwned($resident, $nursingNote);

        $validated = $request->validated();

        $nursingNote->update($validated);

        RecordModified::dispatch(
            NursingNote::class,
            $nursingNote->id,
            $resident->id,
            auth()->id(),
            'update'
        );

        $nursingNote->load('author');

        return (new NursingNoteResource($nursingNote))->response();
    }

    public function destroy(Resident $resident, NursingNote $nursingNote): JsonResponse
    {
        $this->authorizeResident('delete', $resident, auth()->user());
        $this->assertOwned($resident, $nursingNote);

        $nursingNote->delete();

        RecordModified::dispatch(
            NursingNote::class,
            $nursingNote->id,
            $resident->id,
            auth()->id(),
            'delete'
        );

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
