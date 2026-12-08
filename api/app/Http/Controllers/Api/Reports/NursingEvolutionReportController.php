<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\NursingEvolutionFacilityOptionsRequest;
use App\Http\Requests\Reports\NursingEvolutionReportRequest;
use App\Http\Requests\Reports\NursingEvolutionResidentOptionsRequest;
use App\Http\Resources\NursingEvolutionReportRowResource;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\NursingEvolutionReportService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class NursingEvolutionReportController extends Controller
{
    public function index(NursingEvolutionReportRequest $request, NursingEvolutionReportService $service): JsonResponse
    {
        $summary = $service->summary($request);
        $page = $service->paginate($request);
        $this->audit($request, 'view');
        $facility = $request->facility();

        return response()->json(['data' => [
            'facility' => ['id' => $facility->id, 'name' => $facility->name, 'closed' => $facility->isClosed()],
            'period' => ['from' => $request->input('from'), 'to' => $request->input('to'), 'timezone' => $request->timezone()],
            'summary' => $summary,
            'rows' => NursingEvolutionReportRowResource::collection($page->items())->resolve($request),
            'pagination' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'per_page' => $page->perPage(), 'total' => $page->total()],
        ]]);
    }

    public function export(NursingEvolutionReportRequest $request, NursingEvolutionReportService $service, CsvReportExporter $exporter): StreamedResponse
    {
        $this->audit($request, 'export');

        return $exporter->download('nursing-evolutions', $request->input('to'),
            ['note_id', 'recorded_at', 'resident_id', 'resident_name', 'shift', 'author_id', 'author_name', 'facility_id', 'facility_name'],
            $service->rowsForCsv($request));
    }

    /** Facility selector options; not audited (no clinical data beyond names). */
    public function facilities(NursingEvolutionFacilityOptionsRequest $request, NursingEvolutionReportService $service): JsonResponse
    {
        return response()->json(['data' => $service->facilityOptions($request->user())]);
    }

    /** Resident filter options of the selected facility; not audited. */
    public function residents(NursingEvolutionResidentOptionsRequest $request, NursingEvolutionReportService $service): JsonResponse
    {
        return response()->json(['data' => $service->residentOptions($request->facility(), $request->validated('search'))]);
    }

    /** The audited model is the selected facility, own facility included. */
    private function audit(NursingEvolutionReportRequest $request, string $action): void
    {
        RecordAccessed::dispatch('report.nursing-evolutions', (string) $request->facility()->id, null, (string) $request->user()->id, $action);
    }
}
