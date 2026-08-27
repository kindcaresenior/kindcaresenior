<?php

namespace App\Http\Controllers\Api;

use App\Enums\PrescriptionStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StorePrescriptionRequest;
use App\Http\Requests\UpdatePrescriptionRequest;
use App\Http\Resources\PrescriptionResource;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Policies\PrescriptionPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrescriptionController extends Controller
{
    public function index(Request $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('view', $resident, $request->user());

        $prescriptions = $resident->prescriptions()
            ->with(['medication', 'author'])
            ->latest()
            ->get();

        RecordAccessed::dispatch(
            Prescription::class,
            null,
            $resident->id,
            $request->user()->id,
            'view'
        );

        return PrescriptionResource::collection($prescriptions)->response();
    }

    public function store(StorePrescriptionRequest $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('create', $resident, $request->user());

        $validated = $request->validated();

        $prescription = $resident->prescriptions()->create([
            'medication_id' => $validated['medication_id'],
            'author_id' => $request->user()->id,
            'prescribing_doctor' => $validated['prescribing_doctor'] ?? null,
            'dosage' => $validated['dosage'],
            'route' => $validated['route'],
            'frequency_times' => $validated['frequency_times'],
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'] ?? null,
            'instructions' => $validated['instructions'] ?? null,
            'status' => $validated['status'] ?? PrescriptionStatus::Active->value,
        ]);

        RecordModified::dispatch(
            Prescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'create'
        );

        return (new PrescriptionResource($prescription->load(['medication', 'author'])))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdatePrescriptionRequest $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('update', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        $validated = $request->validated();

        $prescription->update($validated);

        RecordModified::dispatch(
            Prescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'update'
        );

        return (new PrescriptionResource($prescription->load(['medication', 'author'])))->response();
    }

    public function destroy(Request $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('delete', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        $prescription->delete();

        RecordModified::dispatch(
            Prescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'delete'
        );

        return response()->json(['message' => 'Prescription soft deleted.'], 200);
    }

    protected function assertOwned(Resident $resident, Prescription $prescription): void
    {
        if ($prescription->resident_id !== $resident->id) {
            abort(404);
        }
    }

    protected function authorizeResident(string $ability, Resident $resident, User $user): void
    {
        if (! app(PrescriptionPolicy::class)->{$ability}($user, $resident)) {
            abort(403);
        }
    }
}
