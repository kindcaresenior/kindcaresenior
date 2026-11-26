<?php

namespace App\Http\Controllers\Api;

use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\AdministerPrnRequest;
use App\Http\Requests\StorePrescriptionRequest;
use App\Http\Requests\UpdatePrescriptionRequest;
use App\Http\Resources\MedicationScheduleResource;
use App\Http\Resources\PrescriptionResource;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Policies\PrescriptionPolicy;
use App\Services\MedicationAdministrationService;
use App\Services\PrescriptionWriteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrescriptionController extends Controller
{
    public function __construct(
        private readonly PrescriptionWriteService $prescriptionWrites,
        private readonly MedicationAdministrationService $administration,
    ) {}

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

        $prescription = $this->prescriptionWrites->create($resident, $request->validated(), $request->user());

        return (new PrescriptionResource($prescription->load(['medication', 'author'])))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('view', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        $prescription->load(['medication', 'author', 'resident']);

        RecordAccessed::dispatch(
            Prescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'view'
        );

        return (new PrescriptionResource($prescription))->response();
    }

    public function update(UpdatePrescriptionRequest $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('update', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        $prescription = $this->prescriptionWrites->update($prescription, $request->validated(), $request->user());

        return (new PrescriptionResource($prescription->load(['medication', 'author'])))->response();
    }

    public function administerPrn(AdministerPrnRequest $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('administerPrn', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        if ($prescription->frequency_type !== PrescriptionFrequencyType::Sos
            || $prescription->status !== PrescriptionStatus::Active) {
            return response()->json([
                'message' => 'PRN administration is only allowed for active SOS prescriptions.',
            ], 422);
        }

        $schedule = $this->administration->administerPrn(
            $prescription,
            $request->user(),
            $request->validated()['notes'] ?? null,
        );

        return (new MedicationScheduleResource($schedule->load(['resident', 'medication', 'prescription'])))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('delete', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        $this->prescriptionWrites->delete($prescription, $request->user());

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
