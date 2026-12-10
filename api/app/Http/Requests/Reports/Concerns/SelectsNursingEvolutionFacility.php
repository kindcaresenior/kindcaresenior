<?php

namespace App\Http\Requests\Reports\Concerns;

use App\Models\Facility;
use App\Policies\ReportPolicy;
use Illuminate\Validation\Rule;

/**
 * Facility selection of the nursing evolutions report (TASK-768a).
 *
 * `facility_id` only selects a facility to authorize: it never widens access.
 * authorize() runs before the rules, so it applies the same integer check the
 * `integer` rule does and only looks the facility up when that check and
 * `min:1` pass. A malformed value is ignored here and rejected by the rules
 * (422). A well-formed id that does not exist, belongs to another operational
 * facility or is closed without the permission gets the same 403.
 * Without `facility_id` (absent or empty) the user's own facility is used.
 */
trait SelectsNursingEvolutionFacility
{
    private ?Facility $selectedFacility = null;

    protected function authorizeFacilitySelection(): bool
    {
        $policy = app(ReportPolicy::class);
        $user = $this->user();

        if (! $policy->viewNursingEvolutionsReport($user)) {
            return false;
        }

        $value = $this->input('facility_id');

        if ($value === null) {
            // No facility to fall back on: the rules return a 422 on facility_id.
            if ($user->facility_id === null) {
                return true;
            }

            return $this->selectFacility((int) $user->facility_id);
        }

        $id = filter_var($value, FILTER_VALIDATE_INT);

        // Malformed, zero or negative: skipped, never looked up.
        if ($id === false || $id < 1) {
            return true;
        }

        return $this->selectFacility($id);
    }

    private function selectFacility(int $id): bool
    {
        $facility = Facility::query()->find($id);

        if ($facility === null || ! app(ReportPolicy::class)->viewNursingEvolutionsOf($this->user(), $facility)) {
            return false;
        }

        $this->selectedFacility = $facility;

        return true;
    }

    protected function facilityRules(): array
    {
        return [
            'facility_id' => [Rule::requiredIf(fn () => $this->user()->facility_id === null), 'nullable', 'integer', 'min:1'],
        ];
    }

    /** Resident ids are checked against the selected facility only. */
    protected function residentRule(): array
    {
        return ['sometimes', 'integer', Rule::exists('residents', 'id')
            // Without a selected facility (facility_id is already invalid) no resident matches.
            ->where('facility_id', $this->selectedFacility?->id ?? 0)
            ->whereNull('deleted_at')];
    }

    /** The authorized facility; the only one services and controllers may use. */
    public function facility(): Facility
    {
        return $this->selectedFacility;
    }
}
