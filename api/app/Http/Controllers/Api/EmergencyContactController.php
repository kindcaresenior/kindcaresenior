<?php

namespace App\Http\Controllers\Api;

use App\Enums\ResidentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexEmergencyContactRequest;
use App\Http\Requests\StoreEmergencyContactRequest;
use App\Http\Requests\UpdateEmergencyContactRequest;
use App\Http\Resources\EmergencyContactResource;
use App\Models\EmergencyContact;
use App\Models\Resident;
use App\Services\EmergencyContactService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class EmergencyContactController extends Controller
{
    public function __construct(private readonly EmergencyContactService $service) {}

    public function index(IndexEmergencyContactRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $contacts = EmergencyContact::query()
            ->where('facility_id', $request->user()->facility_id)
            ->when(isset($filters['type']), fn ($query) => $query->where('type', $filters['type']))
            ->when(isset($filters['resident_id']), fn ($query) => $query->where('resident_id', $filters['resident_id']))
            ->when($request->boolean('general_only'), fn ($query) => $query->whereNull('resident_id'))
            ->orderBy('sos_priority')
            ->orderBy('name')
            ->get();

        return EmergencyContactResource::collection($contacts);
    }

    public function residentContacts(Request $request): JsonResponse
    {
        $this->authorize('viewAny', EmergencyContact::class);
        $facilityId = $request->user()->facility_id;
        abort_if($facilityId === null, 403);

        $linked = EmergencyContact::query()
            ->where('facility_id', $facilityId)
            ->whereNotNull('resident_id')
            ->select('resident_id');

        $residents = Resident::query()
            ->where('facility_id', $facilityId)
            ->where('status', ResidentStatus::Active->value)
            ->where(fn ($query) => $query
                ->where(fn ($primary) => $primary
                    ->where('emergency_contact_name', '<>', '')
                    ->where('emergency_contact_phone', '<>', ''))
                ->orWhereIn('id', $linked))
            ->orderBy('name')
            ->get(['id', 'name', 'room', 'birth_date', 'emergency_contact_name', 'emergency_contact_phone']);

        return response()->json(['data' => $residents->map(fn (Resident $resident) => [
            'id' => $resident->id,
            'name' => $resident->name,
            'room' => $resident->room,
            'age' => $resident->birth_date?->age,
            'emergency_contact_name' => $resident->emergency_contact_name,
            'emergency_contact_phone' => $resident->emergency_contact_phone,
        ])]);
    }

    public function store(StoreEmergencyContactRequest $request): JsonResponse
    {
        $contact = $this->service->create($request->user(), $request->validated());

        return EmergencyContactResource::make($contact)->response()->setStatusCode(201);
    }

    public function show(EmergencyContact $emergencyContact): EmergencyContactResource
    {
        // `Gate::before` lets admins bypass Policies, so the facility is
        // checked explicitly as well.
        abort_unless($emergencyContact->facility_id === auth()->user()->facility_id, 403);
        $this->authorize('view', $emergencyContact);

        return EmergencyContactResource::make($emergencyContact);
    }

    public function update(UpdateEmergencyContactRequest $request, EmergencyContact $emergencyContact): EmergencyContactResource
    {
        return EmergencyContactResource::make(
            $this->service->update($emergencyContact, $request->validated())
        );
    }

    public function destroy(EmergencyContact $emergencyContact): JsonResponse
    {
        abort_unless($emergencyContact->facility_id === auth()->user()->facility_id, 403);
        $this->authorize('delete', $emergencyContact);

        $this->service->delete($emergencyContact);

        return response()->json(['message' => 'Emergency contact deleted.']);
    }
}
