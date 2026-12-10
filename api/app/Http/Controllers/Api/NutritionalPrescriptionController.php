<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreNutritionalPrescriptionRequest;
use App\Http\Requests\UpdateNutritionalPrescriptionRequest;
use App\Http\Resources\NutritionalPrescriptionResource;
use App\Models\NutritionalPrescription;
use App\Models\Resident;
use App\Services\PrescriptionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NutritionalPrescriptionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', NutritionalPrescription::class);

        $query = NutritionalPrescription::query()
            ->where('facility_id', $request->user()->facility_id);

        if ($request->filled('resident_id')) {
            $query->where('resident_id', $request->input('resident_id'));
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $prescriptions = $query->with(['resident', 'dietitian', 'prescribedMeals.items'])
            ->latest()
            ->paginate($request->input('per_page', 15));

        RecordAccessed::dispatch(
            NutritionalPrescription::class,
            null,
            null,
            $request->user()->id,
            'view'
        );

        return NutritionalPrescriptionResource::collection($prescriptions)->response();
    }

    public function store(StoreNutritionalPrescriptionRequest $request): JsonResponse
    {
        $this->authorize('create', NutritionalPrescription::class);

        $validated = $request->validated();

        $resident = Resident::findOrFail($validated['resident_id']);

        $this->authorize('createForResident', [NutritionalPrescription::class, $resident]);

        $prescription = (new PrescriptionService)->createPrescription($validated, $request->user());

        RecordModified::dispatch(
            NutritionalPrescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'create'
        );

        return (new NutritionalPrescriptionResource($prescription->load(['resident', 'dietitian', 'prescribedMeals.items'])))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, NutritionalPrescription $nutritional_prescription): JsonResponse
    {
        $this->authorize('view', $nutritional_prescription);

        $nutritional_prescription->load(['resident', 'dietitian', 'prescribedMeals.items']);

        RecordAccessed::dispatch(
            NutritionalPrescription::class,
            $nutritional_prescription->id,
            $nutritional_prescription->resident_id,
            $request->user()->id,
            'view'
        );

        return (new NutritionalPrescriptionResource($nutritional_prescription))->response();
    }

    public function update(UpdateNutritionalPrescriptionRequest $request, NutritionalPrescription $nutritional_prescription): JsonResponse
    {
        $prescription = (new PrescriptionService)->updatePrescription(
            $nutritional_prescription,
            $request->safe()->only(['is_active', 'notes']),
        );

        RecordModified::dispatch(
            NutritionalPrescription::class,
            $prescription->id,
            $prescription->resident_id,
            $request->user()->id,
            'update'
        );

        return (new NutritionalPrescriptionResource($prescription->load(['resident', 'dietitian', 'prescribedMeals.items'])))->response();
    }
}
