<?php

namespace App\Services\Reports;

use App\Http\Requests\Reports\NursingEvolutionReportRequest;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use App\Policies\ReportPolicy;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

class NursingEvolutionReportService
{
    public function __construct(private readonly ReportPolicy $policy) {}

    /**
     * Facilities the user may select: the own one when the current rule allows
     * it and the closed ones with the closed history access, own first, then
     * by name. ReportPolicy::viewNursingEvolutionsOf decides each one.
     */
    public function facilityOptions(User $user): array
    {
        $ownId = $user->facility_id === null ? null : (int) $user->facility_id;
        $closedHistory = $this->policy->viewClosedFacilityHistory($user);

        return Facility::query()
            ->where(function (Builder $query) use ($ownId, $closedHistory) {
                $query->whereKey($ownId ?? 0);
                if ($closedHistory) {
                    $query->orWhereNotNull('closed_at');
                }
            })
            ->orderBy('name')->orderBy('id')
            ->get(['id', 'name', 'closed_at'])
            ->filter(fn (Facility $facility) => $this->policy->viewNursingEvolutionsOf($user, $facility))
            ->sortBy(fn (Facility $facility) => (int) $facility->id === $ownId ? 0 : 1)
            ->values()
            ->map(fn (Facility $facility) => [
                'id' => $facility->id,
                'name' => $facility->name,
                'closed' => $facility->isClosed(),
                'closed_at' => $facility->closed_at?->toIso8601String(),
                'is_own' => (int) $facility->id === $ownId,
            ])
            ->all();
    }

    /** Up to 20 residents of the facility by name, discharged ones included. */
    public function residentOptions(Facility $facility, ?string $search): array
    {
        return Resident::query()
            ->where('facility_id', $facility->id)
            ->when($search !== null && $search !== '', fn (Builder $query) => $query->where('name', 'like', '%'.addcslashes($search, '%_\\').'%'))
            ->orderBy('name')->orderBy('id')
            ->limit(20)
            ->get(['id', 'name'])
            ->map(fn (Resident $resident) => ['id' => $resident->id, 'name' => $resident->name])
            ->all();
    }

    private function query(NursingEvolutionReportRequest $request): Builder
    {
        return NursingNote::query()
            ->forReportPeriod($request->facility()->id, $request->start()->utc(), $request->end()->utc())
            ->when($request->filled('resident_id'), fn (Builder $query) => $query->where('resident_id', $request->input('resident_id')))
            ->when($request->filled('shift'), fn (Builder $query) => $query->where('shift', $request->input('shift')));
    }

    public function summary(NursingEvolutionReportRequest $request): array
    {
        $summary = $this->query($request)->selectRaw('COUNT(*) as total_notes, COUNT(DISTINCT resident_id) as residents_with_notes')->first();

        return ['total_notes' => (int) $summary->total_notes, 'residents_with_notes' => (int) $summary->residents_with_notes];
    }

    private function orderedQuery(NursingEvolutionReportRequest $request): Builder
    {
        return $this->query($request)
            ->with(['resident:id,name', 'author' => fn ($q) => $q->withTrashed()->select('id', 'name')])
            ->orderByDesc('recorded_at')->orderByDesc('id');
    }

    public function paginate(NursingEvolutionReportRequest $request): LengthAwarePaginator
    {
        return $this->orderedQuery($request)->with(['vitalSign' => fn ($q) => $q->withTrashed()])->paginate(25);
    }

    public function rowsForCsv(NursingEvolutionReportRequest $request): iterable
    {
        $facility = $request->facility();
        $last = null;
        do {
            $query = $this->orderedQuery($request);
            if ($last) {
                $query->where(fn (Builder $q) => $q->where('recorded_at', '<', $last->recorded_at)
                    ->orWhere(fn (Builder $q) => $q->where('recorded_at', $last->recorded_at)->where('id', '<', $last->id)));
            }
            $notes = $query->limit(500)->get();
            foreach ($notes as $note) {
                yield [$note->id, $note->recorded_at->copy()->setTimezone($request->timezone()), $note->resident_id,
                    $note->resident->name, $note->shift->value, $note->author_id, $note->author?->name, $facility->id, $facility->name];
            }
            $last = $notes->last();
        } while ($notes->count() === 500);
    }
}
