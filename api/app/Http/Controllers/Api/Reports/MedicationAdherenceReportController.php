<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\MedicationAdherenceReportRequest;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\MedicationAdherenceReportService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MedicationAdherenceReportController extends Controller
{
    /** @var array<int, string> */
    public const CSV_COLUMNS = [
        'resident_id', 'resident_name', 'room', 'scheduled', 'administered',
        'late', 'pending', 'cancelled', 'adherence_rate',
    ];

    public function index(MedicationAdherenceReportRequest $request): JsonResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        return response()->json([
            'data' => app(MedicationAdherenceReportService::class)->build(
                $facilityId,
                $request->fromDate(),
                $request->toDate(),
                $this->residentId($request),
                $this->statuses($request),
            ),
        ]);
    }

    public function export(MedicationAdherenceReportRequest $request): StreamedResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        RecordAccessed::dispatch(
            // The report slug goes in model_type: audit_logs.model_id is an integer
            // column and a report has no row id.
            modelClass: 'report.medication-adherence',
            modelId: null,
            residentId: null,
            userId: (string) $request->user()->id,
            action: 'export',
        );

        return app(CsvReportExporter::class)->download(
            slug: 'medication-adherence',
            date: $request->toDate()->toDateString(),
            columns: self::CSV_COLUMNS,
            rows: app(MedicationAdherenceReportService::class)->csvRows(
                $facilityId,
                $request->fromDate(),
                $request->toDate(),
                $this->residentId($request),
                $this->statuses($request),
            ),
        );
    }

    private function residentId(MedicationAdherenceReportRequest $request): ?int
    {
        $residentId = $request->input('resident_id');

        return $residentId === null ? null : (int) $residentId;
    }

    /** @return array<int, string> */
    private function statuses(MedicationAdherenceReportRequest $request): array
    {
        return array_values((array) $request->input('status', []));
    }
}
