<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\DateRangeRequest;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\OccupancyReportService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OccupancyReportController extends Controller
{
    /** @var array<int, string> */
    public const CSV_COLUMNS = [
        'resident_id', 'name', 'room', 'status', 'care_status',
        'birth_date', 'age', 'admission_date', 'discharge_date',
    ];

    public function index(DateRangeRequest $request): JsonResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        return response()->json([
            'data' => app(OccupancyReportService::class)->build(
                $facilityId,
                $request->fromDate(),
                $request->toDate(),
            ),
        ]);
    }

    public function export(DateRangeRequest $request): StreamedResponse
    {
        $facilityId = (int) $request->user()->facility_id;
        $from = $request->fromDate();
        $to = $request->toDate();

        RecordAccessed::dispatch(
            // The report slug goes in model_type: audit_logs.model_id is an integer
            // column and a report has no row id.
            modelClass: 'report.occupancy',
            modelId: null,
            residentId: null,
            userId: (string) $request->user()->id,
            action: 'export',
        );

        return app(CsvReportExporter::class)->download(
            slug: 'occupancy',
            date: $to->toDateString(),
            columns: self::CSV_COLUMNS,
            rows: app(OccupancyReportService::class)->csvRows($facilityId, $from, $to),
        );
    }
}
