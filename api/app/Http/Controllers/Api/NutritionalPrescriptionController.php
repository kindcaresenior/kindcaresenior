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
use App\Policies\NutritionalPrescriptionPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NutritionalPrescriptionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeAbility('viewAny', null, $request->user());

        $query = NutritionalPrescription::query()
            ->where('facility_id', $request->user()->facility_id);

        if ($request->filled('resident_id')) {
            $query->where('resident_id', $request->input('resident_id'));
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $prescriptions = $query->with(['resident', 'dietitian'])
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
        $this->authorizeAbility('create', null, $request->user());

        $validated = $request->validated();

        $resident = Resident::findOrFail($validated['resident_id']);

        $this->ensureSameFacility($resident, $request->user());

        $prescription = NutritionalPrescription::create([
            ...$validated,
            'facility_id' => $request->user()->facility_id,
            'dietitian_id' => $request->user()->id,
            'route' => $validated['route'] ?? 'oral',
            'thickening_level' => $validated['thickening_level'] ?? 'none',
        ]);

        RecordModified::dispatch(
            NutritionalPrescription::class,
            $prescription->id,
            $resident->id,
            $request->user()->id,
            'create'
        );

        return (new NutritionalPrescriptionResource($prescription->load(['resident', 'dietitian'])))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, NutritionalPrescription $nutritional_prescription): JsonResponse
    {
        $user = $request->user();
        $this->authorizeAbility('view', $nutritional_prescription, $user);

        $nutritional_prescription->load(['resident', 'dietitian']);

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
        $this->authorizeAbility('update', $nutritional_prescription, $request->user());

        $nutritional_prescription->update($request->validated());

        RecordModified::dispatch(
            NutritionalPrescription::class,
            $nutritional_prescription->id,
            $nutritional_prescription->resident_id,
            $request->user()->id,
            'update'
        );

        return (new NutritionalPrescriptionResource($nutritional_prescription->load(['resident', 'dietitian'])))->response();
    }

    public function destroy(Request $request, NutritionalPrescription $nutritional_prescription): JsonResponse
    {
        $this->authorizeAbility('delete', $nutritional_prescription, $request->user());

        $nutritional_prescription->delete();

        RecordModified::dispatch(
            NutritionalPrescription::class,
            $nutritional_prescription->id,
            $nutritional_prescription->resident_id,
            $request->user()->id,
            'delete'
        );

        return response()->json(['message' => 'Nutritional prescription soft deleted.'], 200);
    }

    protected function authorizeAbility(string $ability, ?NutritionalPrescription $nutritional_prescription, $user): void
    {
        $policy = app(NutritionalPrescriptionPolicy::class);

        if ($nutritional_prescription) {
            if (! $policy->{$ability}($user, $nutritional_prescription)) {
                abort(403);
            }
        } else {
            if (! $policy->{$ability}($user)) {
                abort(403);
            }
        }
    }

    protected function ensureSameFacility(Resident $resident, $user): void
    {
        if ($resident->facility_id !== $user->facility_id) {
            abort(403);
        }
    }
}
