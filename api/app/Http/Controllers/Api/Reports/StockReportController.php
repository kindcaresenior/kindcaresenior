<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\StockReportRequest;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\StockReportService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StockReportController extends Controller
{
    /** @var array<int, string> */
    public const CSV_COLUMNS = [
        'medication_id', 'name', 'active_ingredient', 'form', 'stock_quantity',
        'stock_unit', 'minimum_stock_threshold', 'stock_level', 'lot_number',
        'expiration_date', 'days_to_expire', 'controlled', 'prescription_type', 'status',
    ];

    public function index(StockReportRequest $request): JsonResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        return response()->json([
            'data' => app(StockReportService::class)->build(
                $facilityId,
                now()->startOfDay(),
                $this->filters($request),
            ),
        ]);
    }

    public function export(StockReportRequest $request): StreamedResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        RecordAccessed::dispatch(
            // The report slug goes in model_type: audit_logs.model_id is an integer
            // column and a report has no row id.
            modelClass: 'report.stock',
            modelId: null,
            residentId: null,
            userId: (string) $request->user()->id,
            action: 'export',
        );

        return app(CsvReportExporter::class)->download(
            slug: 'stock',
            date: $request->toDate()->toDateString(),
            columns: self::CSV_COLUMNS,
            rows: app(StockReportService::class)->csvRows(
                $facilityId,
                now()->startOfDay(),
                $this->filters($request),
            ),
        );
    }

    private function filters(StockReportRequest $request): array
    {
        return array_filter([
            'below_minimum' => $request->boolean('below_minimum'),
            'controlled' => $request->boolean('controlled'),
            'expiring_in_days' => $request->filled('expiring_in_days')
                ? (int) $request->input('expiring_in_days')
                : null,
            'search' => $request->filled('search') ? (string) $request->input('search') : null,
        ], fn ($value) => $value !== null && $value !== false);
    }
}
