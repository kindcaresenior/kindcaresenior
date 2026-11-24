<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\NursingEvolutionReportRequest;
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

        return response()->json(['data' => [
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
            ['note_id', 'recorded_at', 'resident_id', 'resident_name', 'shift', 'author_id', 'author_name'],
            $service->rowsForCsv($request));
    }

    private function audit(NursingEvolutionReportRequest $request, string $action): void
    {
        RecordAccessed::dispatch('report.nursing-evolutions', null, null, (string) $request->user()->id, $action);
    }
}
