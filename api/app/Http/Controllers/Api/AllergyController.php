<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAllergyRequest;
use App\Http\Resources\AllergyCatalogResource;
use App\Http\Resources\AllergyResource;
use App\Models\Allergy;
use App\Models\Resident;
use App\Models\User;
use App\Policies\AllergyPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AllergyController extends Controller
{
    public function catalog(Request $request): JsonResponse
    {
        if (! app(AllergyPolicy::class)->viewCatalog($request->user())) {
            abort(403);
        }

        $allergies = Allergy::query()->orderBy('name')->get(['id', 'name', 'category']);

        return AllergyCatalogResource::collection($allergies)->response();
    }

    public function index(Request $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('view', $resident, $request->user());

        $allergies = $resident->allergies()
            ->withPivot(['severity', 'notes', 'identified_at'])
            ->get();

        RecordAccessed::dispatch(
            Allergy::class,
            null,
            $resident->id,
            $request->user()->id,
            'view'
        );

        return AllergyResource::collection($allergies)->response();
    }

    public function store(StoreAllergyRequest $request, Resident $resident): JsonResponse
    {
        $this->authorizeResident('create', $resident, $request->user());

        $validated = $request->validated();

        if (! empty($validated['allergy_id'])) {
            $allergy = Allergy::findOrFail($validated['allergy_id']);
        } else {
            $allergy = Allergy::firstOrCreate(
                ['name' => $validated['name']],
                ['category' => $validated['category'] ?? null]
            );
        }

        if ($resident->allergies()->whereKey($allergy->id)->exists()) {
            return response()->json(
                ['message' => 'Allergy already associated with this resident.'],
                422
            );
        }

        $resident->allergies()->attach($allergy->id, [
            'severity' => $validated['severity'],
            'notes' => $validated['notes'] ?? null,
            'identified_at' => $validated['identified_at'] ?? null,
        ]);

        RecordModified::dispatch(
            Allergy::class,
            $allergy->id,
            $resident->id,
            $request->user()->id,
            'create'
        );

        $attached = $resident->allergies()
            ->withPivot(['severity', 'notes', 'identified_at'])
            ->whereKey($allergy->id)
            ->first();

        return (new AllergyResource($attached))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, Resident $resident, Allergy $allergy): JsonResponse
    {
        $this->authorizeResident('delete', $resident, $request->user());

        $detached = $resident->allergies()->detach($allergy->id);

        if ($detached === 0) {
            return response()->json(['message' => 'Association not found.'], 404);
        }

        RecordModified::dispatch(
            Allergy::class,
            $allergy->id,
            $resident->id,
            $request->user()->id,
            'delete'
        );

        return response()->json(['message' => 'Allergy association removed.'], 200);
    }

    protected function authorizeResident(string $ability, Resident $resident, User $user): void
    {
        if (! app(AllergyPolicy::class)->{$ability}($user, $resident)) {
            abort(403);
        }
    }
}
