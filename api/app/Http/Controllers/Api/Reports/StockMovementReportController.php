<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\StockMovementMedicationOptionsRequest;
use App\Http\Requests\Reports\StockMovementReportRequest;
use App\Http\Resources\StockMovementReportRowResource;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\StockMovementReportService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StockMovementReportController extends Controller
{
    private const CSV_COLUMNS = [
        'movement_id', 'created_at', 'type', 'medication_id', 'medication_name', 'medication_dosage',
        'quantity_before', 'quantity_change', 'quantity_after', 'requested_quantity',
        'stock_unit', 'previous_stock_unit', 'lot_number', 'expiration_date',
        'storage_location_id', 'storage_location_name', 'medication_schedule_id', 'resident_name',
        'user_id', 'user_name',
    ];

    public function index(StockMovementReportRequest $request, StockMovementReportService $service): JsonResponse
    {
        $period = $request->period();
        $report = $service->index($request, $period);
        $page = $report['page'];
        $this->audit($request, 'view');

        return response()->json(['data' => [
            'period' => ['from' => $period->from, 'to' => $period->to, 'timezone' => $period->timezone],
            'history_started_at' => $report['history_started_at'],
            'summary' => $report['summary'],
            'rows' => StockMovementReportRowResource::collection($page->items())->resolve($request),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]]);
    }

    public function medications(StockMovementMedicationOptionsRequest $request, StockMovementReportService $service): JsonResponse
    {
        return response()->json(['data' => $service->medicationOptions(
            $request->user()->facility_id,
            $request->validated('ids'),
            $request->validated('search'),
        )]);
    }

    public function export(StockMovementReportRequest $request, StockMovementReportService $service, CsvReportExporter $exporter): StreamedResponse
    {
        $period = $request->period();
        $this->audit($request, 'export');

        return $exporter->download(
            'stock-movements',
            $period->to,
            self::CSV_COLUMNS,
            $service->csvRows($request, $period),
            decimalColumns: ['quantity_before', 'quantity_change', 'quantity_after', 'requested_quantity'],
        );
    }

    private function audit(StockMovementReportRequest $request, string $action): void
    {
        RecordAccessed::dispatch('report.stock-movements', null, null, (string) $request->user()->id, $action);
    }
}
