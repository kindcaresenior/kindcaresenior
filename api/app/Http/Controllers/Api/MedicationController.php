<?php

namespace App\Http\Controllers\Api;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMedicationRequest;
use App\Http\Requests\UpdateMedicationRequest;
use App\Http\Resources\MedicationResource;
use App\Models\Medication;
use App\Models\MedicationStockAlert;
use App\Services\MedicationScheduleGenerator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MedicationController extends Controller
{
    public function __construct(
        private readonly MedicationScheduleGenerator $scheduleGenerator
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $this->authorize('viewAny', Medication::class);

        $request->validate([
            'status' => ['sometimes', 'string', 'in:'.implode(',', MedicationStatus::values())],
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $query = Medication::query()
            ->with('storageLocation')
            ->where('facility_id', $user->facility_id)
            ->when($request->filled('status'), function ($q) use ($request) {
                $q->where('status', $request->input('status'));
            })
            ->when($request->filled('search'), function ($q) use ($request) {
                $search = $request->input('search');
                $escaped = addcslashes($search, '%_\\');
                $q->where(function ($sub) use ($escaped) {
                    $sub->where('name', 'like', "%{$escaped}%")
                        ->orWhere('active_ingredient', 'like', "%{$escaped}%")
                        ->orWhere('dosage', 'like', "%{$escaped}%");
                });
            })
            ->latest();

        $medications = $query->paginate(20);

        RecordAccessed::dispatch(
            Medication::class,
            null,
            null,
            $user->id,
            'view'
        );

        return MedicationResource::collection($medications);
    }

    public function store(StoreMedicationRequest $request): JsonResponse
    {
        $this->authorize('create', Medication::class);

        $validated = $request->validated();

        $validated['facility_id'] = $request->user()->facility_id;
        $validated['stock_quantity'] = $validated['stock_quantity'] ?? 0;
        $validated['stock_unit'] = $validated['stock_unit'] ?? 'unidade';
        $validated['minimum_stock_threshold'] = $validated['minimum_stock_threshold'] ?? 0;
        $validated['form'] = $validated['form'] ?? MedicationForm::Oral->value;
        $validated['status'] = $validated['status'] ?? MedicationStatus::Active->value;

        $medication = Medication::create($validated);
        $medication->load('storageLocation');

        RecordModified::dispatch(
            Medication::class,
            $medication->id,
            null,
            $request->user()->id,
            'create'
        );

        return (new MedicationResource($medication))->response()->setStatusCode(201);
    }

    public function show(Medication $medication): MedicationResource
    {
        $this->authorize('view', $medication);

        $medication->load('storageLocation');

        RecordAccessed::dispatch(
            Medication::class,
            $medication->id,
            null,
            request()->user()->id,
            'view'
        );

        return new MedicationResource($medication);
    }

    public function update(UpdateMedicationRequest $request, Medication $medication): MedicationResource
    {
        $this->authorize('update', $medication);

        $validated = $request->validated();

        $medication->update($validated);
        $medication->load('storageLocation');

        // Discontinuing (or reactivating) changes which doses still apply today.
        if ($medication->wasChanged('status')) {
            $this->scheduleGenerator->syncForMedication($medication, null, $request->user()->id);
        }

        RecordModified::dispatch(
            Medication::class,
            $medication->id,
            null,
            $request->user()->id,
            'update'
        );

        return new MedicationResource($medication);
    }

    public function destroy(Medication $medication): JsonResponse
    {
        $this->authorize('delete', $medication);

        if ($medication->status !== MedicationStatus::Discontinued) {
            return response()->json([
                'message' => 'The given data was invalid.',
                'errors' => ['status' => ['Only discontinued medications can be deleted.']],
            ], 422);
        }

        if ($medication->hasAssociations()) {
            return response()->json([
                'message' => 'The given data was invalid.',
                'errors' => ['medication' => ['A medication with prescriptions or schedules cannot be deleted.']],
            ], 422);
        }

        $medication->delete();

        // A deleted medication must not keep an open stock alert.
        MedicationStockAlert::where('medication_id', $medication->id)
            ->where('status', 'active')
            ->update(['status' => 'resolved', 'resolved_at' => now()]);

        RecordModified::dispatch(
            Medication::class,
            $medication->id,
            null,
            request()->user()->id,
            'delete'
        );

        return response()->json([
            'message' => 'Medication soft deleted.',
            'id' => $medication->id,
        ]);
    }
}
