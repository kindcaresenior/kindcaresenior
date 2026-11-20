<?php

namespace App\Http\Controllers\Api;

use App\Enums\MedicationScheduleStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\AdministerPrnRequest;
use App\Http\Requests\StorePrescriptionRequest;
use App\Http\Requests\UpdatePrescriptionRequest;
use App\Http\Resources\MedicationScheduleResource;
use App\Http\Resources\PrescriptionResource;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Policies\PrescriptionPolicy;
use App\Services\MedicationScheduleGenerator;
use App\Services\PrescriptionFrequencyCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrescriptionController extends Controller
{
    public function __construct(
        private readonly PrescriptionFrequencyCalculator $frequencyCalculator,
        private readonly MedicationScheduleGenerator $scheduleGenerator,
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

        $validated = $request->validated();

        $prescription = $resident->prescriptions()->create([
            'medication_id' => $validated['medication_id'],
            'author_id' => $request->user()->id,
            'prescribing_doctor' => $validated['prescribing_doctor'] ?? null,
            'dosage' => $validated['dosage'],
            'route' => $validated['route'],
            'frequency_type' => $validated['frequency_type'],
            'interval_hours' => $validated['interval_hours'] ?? null,
            'first_dose_time' => $validated['first_dose_time'] ?? null,
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'] ?? null,
            'instructions' => $validated['instructions'] ?? null,
            'status' => $validated['status'] ?? PrescriptionStatus::Active->value,
        ]);

        $this->applyFrequencyTimes($prescription, $validated);

        $prescription->save();

        $this->scheduleGenerator->syncForPrescription($prescription);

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

        $prescription->update($request->validated());

        $this->applyFrequencyTimes($prescription, $request->validated());

        $prescription->save();

        $this->scheduleGenerator->syncForPrescription($prescription);

        RecordModified::dispatch(
            Prescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'update'
        );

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

        $now = now();

        $schedule = MedicationSchedule::create([
            'prescription_id' => $prescription->id,
            'resident_id' => $prescription->resident_id,
            'medication_id' => $prescription->medication_id,
            'scheduled_at' => $now,
            'status' => MedicationScheduleStatus::Administered->value,
            'administered_at' => $now,
            'administered_by' => $request->user()->id,
            'notes' => $request->validated()['notes'] ?? null,
        ]);

        RecordModified::dispatch(
            MedicationSchedule::class,
            $schedule->id,
            $prescription->resident_id,
            $request->user()->id,
            'create'
        );

        return (new MedicationScheduleResource($schedule->load(['resident', 'medication', 'prescription'])))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, Resident $resident, Prescription $prescription): JsonResponse
    {
        $this->authorizeResident('delete', $resident, $request->user());
        $this->assertOwned($resident, $prescription);

        $prescription->delete();

        $this->scheduleGenerator->syncForPrescription($prescription);

        RecordModified::dispatch(
            Prescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'delete'
        );

        return response()->json(['message' => 'Prescription soft deleted.'], 200);
    }

    /**
     * Compute and persist the derived frequency fields.
     *
     * `frequency_times` is always system-computed: fixed schedules get the
     * times generated by the calculator; SOS prescriptions force
     * interval_hours, first_dose_time and frequency_times to null.
     */
    private function applyFrequencyTimes(Prescription $prescription, array $validated): void
    {
        $frequencyType = isset($validated['frequency_type'])
            ? PrescriptionFrequencyType::from($validated['frequency_type'])
            : $prescription->frequency_type;

        if ($frequencyType === PrescriptionFrequencyType::Sos) {
            $prescription->interval_hours = null;
            $prescription->first_dose_time = null;
            $prescription->frequency_times = null;

            return;
        }

        $intervalHours = $validated['interval_hours']
            ?? $prescription->interval_hours
            ?? 0;

        $firstDoseTime = $validated['first_dose_time']
            ?? $prescription->first_dose_time
            ?? '00:00';

        $prescription->interval_hours = $intervalHours;
        $prescription->first_dose_time = $firstDoseTime;
        $prescription->frequency_times = $this->frequencyCalculator->calculate($intervalHours, $firstDoseTime);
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
