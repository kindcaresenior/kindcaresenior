<?php

namespace App\Services;

use App\Models\Allergy;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Support\Collection;

class AllergyNamesService
{
    /**
     * Allergy names of the requested residents of the user's facility, keyed
     * by resident id. A resident without allergies maps to an empty
     * collection. Ids that do not exist, were soft deleted or belong to
     * another facility are left out, without revealing which case applies.
     *
     * @param  list<int>  $residentIds
     * @return Collection<int, Collection<int, Allergy>>
     */
    public function byResident(array $residentIds, User $user): Collection
    {
        return Resident::query()
            ->where('facility_id', $user->facility_id)
            ->whereIn('id', $residentIds)
            ->with(['allergies' => fn ($query) => $query->select('allergies.id', 'allergies.name')->orderBy('allergies.name')])
            ->get(['id'])
            ->mapWithKeys(fn (Resident $resident) => [$resident->id => $resident->allergies]);
    }
}
