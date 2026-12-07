<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Concerns\ChecksResidentRecordOwnership;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexNursingNoteRequest;
use App\Http\Requests\StoreNursingNoteRequest;
use App\Http\Requests\UpdateNursingNoteRequest;
use App\Http\Resources\NursingNoteResource;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Services\NursingNoteWriteService;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NursingNoteController extends Controller
{
    use ChecksResidentRecordOwnership;

    public function index(IndexNursingNoteRequest $request, Resident $resident, SystemSettingsService $settings): JsonResponse
    {
        $this->authorize('view', [NursingNote::class, $resident]);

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
            $request->user()->id,
            'view'
        );

        return NursingNoteResource::collection($notes)->response();
    }

    public function store(StoreNursingNoteRequest $request, Resident $resident, NursingNoteWriteService $service): JsonResponse
    {
        $this->authorize('create', [NursingNote::class, $resident]);

        $note = $service->create($resident, $request->user(), $request->validated());

        return (new NursingNoteResource($note))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateNursingNoteRequest $request, Resident $resident, NursingNote $nursingNote, NursingNoteWriteService $service): JsonResponse
    {
        $this->authorize('update', [NursingNote::class, $resident]);
        $this->assertOwned($resident, $nursingNote);

        $note = $service->update($resident, $nursingNote, $request->user(), $request->validated());

        return (new NursingNoteResource($note))->response();
    }

    public function destroy(Request $request, Resident $resident, NursingNote $nursingNote, NursingNoteWriteService $service): JsonResponse
    {
        $this->authorize('delete', [NursingNote::class, $resident]);
        $this->assertOwned($resident, $nursingNote);

        $service->delete($resident, $nursingNote, $request->user());

        return response()->json(['message' => 'Nursing note deleted.'], 200);
    }
}
