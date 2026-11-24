<?php

namespace App\Services\Reports;

use App\Http\Requests\Reports\NursingEvolutionReportRequest;
use App\Models\NursingNote;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

class NursingEvolutionReportService
{
    private function query(NursingEvolutionReportRequest $request): Builder
    {
        return NursingNote::query()
            ->whereHas('resident', fn (Builder $query) => $query->where('facility_id', $request->user()->facility_id))
            ->where('recorded_at', '>=', $request->start()->utc())
            ->where('recorded_at', '<', $request->end()->utc())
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
                    $note->resident->name, $note->shift->value, $note->author_id, $note->author?->name];
            }
            $last = $notes->last();
        } while ($notes->count() === 500);
    }
}
