<?php

namespace App\Http\Controllers\Api\Reports;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\Reports\NutritionReportRequest;
use App\Services\Reports\CsvReportExporter;
use App\Services\Reports\NutritionReportService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class NutritionReportController extends Controller
{
    /** @var array<int, string> */
    public const CSV_COLUMNS = [
        'resident_id', 'resident_name', 'room', 'meals_logged',
        'average_acceptance_percentage', 'refusals', 'incidents',
        'hydration_ml_total', 'hydration_days', 'hydration_target_ml', 'hydration_percentage',
    ];

    public function index(NutritionReportRequest $request): JsonResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        return response()->json([
            'data' => app(NutritionReportService::class)->build(
                $facilityId,
                $request->fromDate(),
                $request->toDate(),
                $this->dietType($request),
                $this->mealType($request),
            ),
        ]);
    }

    public function export(NutritionReportRequest $request): StreamedResponse
    {
        $facilityId = (int) $request->user()->facility_id;

        RecordAccessed::dispatch(
            modelClass: 'report',
            modelId: 'nutrition',
            residentId: null,
            userId: (string) $request->user()->id,
            action: 'export',
        );

        return app(CsvReportExporter::class)->download(
            slug: 'nutrition',
            date: $request->toDate()->toDateString(),
            columns: self::CSV_COLUMNS,
            rows: app(NutritionReportService::class)->csvRows(
                $facilityId,
                $request->fromDate(),
                $request->toDate(),
                $this->dietType($request),
                $this->mealType($request),
            ),
        );
    }

    private function dietType(NutritionReportRequest $request): ?string
    {
        $dietType = $request->input('diet_type');

        return $dietType === null ? null : (string) $dietType;
    }

    private function mealType(NutritionReportRequest $request): ?string
    {
        $mealType = $request->input('meal_type');

        return $mealType === null ? null : (string) $mealType;
    }
}
