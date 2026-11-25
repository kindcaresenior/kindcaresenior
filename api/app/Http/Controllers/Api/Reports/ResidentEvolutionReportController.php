<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\ResidentEvolutionReportRequest;
use App\Http\Resources\ResidentEvolutionChartsResource;
use App\Http\Resources\ResidentEvolutionMedicationResource;
use App\Http\Resources\ResidentEvolutionOverviewResource;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\ResidentEvolutionReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ResidentEvolutionReportController extends Controller
{
    public function overview(ResidentEvolutionReportRequest $request, ResidentEvolutionReportService $service): ResidentEvolutionOverviewResource
    {
        $user = $request->user();
        $report = $service->overview($user->facility_id, $request->residentId(), $request->period());
        $service->audit($user, $request->residentId(), 'view');

        return ResidentEvolutionOverviewResource::make($report);
    }

    public function charts(ResidentEvolutionReportRequest $request, ResidentEvolutionReportService $service): ResidentEvolutionChartsResource
    {
        $user = $request->user();
        $report = $service->charts($user->facility_id, $request->residentId(), $request->period());
        $service->audit($user, $request->residentId(), 'view');

        return ResidentEvolutionChartsResource::make($report);
    }

    public function medication(ResidentEvolutionReportRequest $request, ResidentEvolutionReportService $service): ResidentEvolutionMedicationResource
    {
        $user = $request->user();
        $report = $service->medication($user->facility_id, $request->residentId(), $request->period());
        $service->audit($user, $request->residentId(), 'view');

        return ResidentEvolutionMedicationResource::make($report);
    }

    public function export(ResidentEvolutionReportRequest $request, ResidentEvolutionReportService $service, CsvReportExporter $exporter): StreamedResponse
    {
        $user = $request->user();
        $residentId = $request->residentId();
        $period = $request->period();
        $rows = $service->rowsForCsv($user->facility_id, $residentId, $period);
        $service->audit($user, $residentId, 'export');

        return $exporter->download("resident-evolution-{$residentId}", $period->to, ResidentEvolutionReportService::CSV_COLUMNS, $rows);
    }
}
