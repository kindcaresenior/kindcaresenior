<?php

namespace App\Services\Reports;

use App\Enums\StockMovementType;
use App\Http\Requests\Reports\StockMovementReportRequest;
use App\Models\MedicationStockMovement;
use App\Support\LocalDateRange;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use PDO;

class StockMovementReportService
{
    private const PAGE_SIZE = 25;

    public function index(StockMovementReportRequest $request, LocalDateRange $period): array
    {
        $facilityId = $request->user()->facility_id;
        $query = $this->filteredQuery($request, $period);
        $firstMovementAt = $this->facilityMovements($facilityId)->min('created_at');
        $page = (int) $request->validated('page', 1);
        $total = (clone $query)->count();
        $rows = $page <= (int) ceil($total / self::PAGE_SIZE)
            ? $this->latestFirst(clone $query)->forPage($page, self::PAGE_SIZE)->get()
            : [];

        return [
            'history_started_at' => $firstMovementAt === null
                ? null
                : CarbonImmutable::parse($firstMovementAt, 'UTC')->setTimezone($period->timezone)->toIso8601String(),
            'summary' => [
                'entries' => $this->summarize(clone $query, false),
                'deductions' => $this->summarize(clone $query, true),
            ],
            'page' => new LengthAwarePaginator($rows, $total, self::PAGE_SIZE, $page),
        ];
    }

    public function medicationOptions(int $facilityId, ?array $ids, ?string $search): array
    {
        $ranked = $this->facilityMovements($facilityId)
            ->select('medication_id', 'medication_name', 'medication_dosage')
            ->selectRaw('ROW_NUMBER() OVER (PARTITION BY medication_id ORDER BY created_at DESC, id DESC) AS row_rank');
        if ($ids !== null) {
            $ranked->whereIn('medication_id', $ids);
        } elseif ($search !== null && $search !== '') {
            $pattern = '%'.strtr(mb_strtolower($search), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $fold = $this->caseFoldFunction();
            $matchingMedications = $this->facilityMovements($facilityId)
                ->select('medication_id')
                ->where(fn ($query) => $query
                    ->whereRaw("$fold(medication_name) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("$fold(medication_dosage) LIKE ? ESCAPE '!'", [$pattern]));
            $ranked->whereIn('medication_id', $matchingMedications);
        }

        return DB::query()->fromSub($ranked, 'ranked')
            ->where('row_rank', 1)
            ->orderBy('medication_name')->orderBy('medication_id')
            ->limit(50)
            ->get()
            ->map(fn ($option) => [
                'id' => (int) $option->medication_id,
                'name' => $option->medication_name,
                'dosage' => $option->medication_dosage,
            ])->all();
    }

    public function csvRows(StockMovementReportRequest $request, LocalDateRange $period): iterable
    {
        $query = $this->latestFirst($this->filteredQuery($request, $period));
        $last = null;
        do {
            $batch = clone $query;
            if ($last !== null) {
                $timestamp = $last->getRawOriginal('created_at');
                $batch->where(fn (Builder $query) => $query->where('created_at', '<', $timestamp)
                    ->orWhere(fn (Builder $query) => $query->where('created_at', $timestamp)->where('id', '<', $last->id)));
            }

            $movements = $batch->limit(500)->get();
            foreach ($movements as $movement) {
                yield [
                    $movement->id,
                    $movement->created_at->copy()->setTimezone($period->timezone),
                    $movement->type->value,
                    $movement->medication_id, $movement->medication_name, $movement->medication_dosage,
                    $movement->quantity_before, $movement->quantity_change, $movement->quantity_after, $movement->requested_quantity,
                    $movement->stock_unit, $movement->previous_stock_unit,
                    $movement->lot_number, $movement->expiration_date?->toDateString(),
                    $movement->storage_location_id, $movement->storage_location_name,
                    $movement->medication_schedule_id, $movement->resident_name,
                    $movement->user_id, $movement->user_name,
                ];
            }
            $last = $movements->last();
        } while ($movements->count() === 500);
    }

    private function filteredQuery(StockMovementReportRequest $request, LocalDateRange $period): Builder
    {
        $query = $this->facilityMovements($request->user()->facility_id)
            ->where('created_at', '>=', $period->startUtc)
            ->where('created_at', '<', $period->endUtc);

        if ($medicationId = $request->validated('medication_id')) {
            $query->where('medication_id', $medicationId);
        }
        if ($types = $request->validated('type')) {
            $query->whereIn('type', $types);
        }

        return $query;
    }

    private function facilityMovements(int $facilityId): Builder
    {
        return MedicationStockMovement::query()->where('facility_id', $facilityId);
    }

    private function latestFirst(Builder $query): Builder
    {
        return $query->orderByDesc('created_at')->orderByDesc('id');
    }

    private function summarize(Builder $query, bool $deductions): array
    {
        $groups = 'PARTITION BY medication_id, stock_unit';
        $ranked = $query->whereIn('type', $deductions
            ? [StockMovementType::DoseDeduction->value]
            : [StockMovementType::Entry->value, StockMovementType::InitialEntry->value])
            ->select('medication_id', 'medication_name', 'medication_dosage', 'stock_unit')
            ->selectRaw("COUNT(*) OVER ($groups) AS movements")
            ->selectRaw("ROW_NUMBER() OVER ($groups ORDER BY created_at DESC, id DESC) AS row_rank");

        if ($deductions) {
            $ranked->selectRaw("SUM(ABS(quantity_change)) OVER ($groups) AS deducted_quantity")
                ->selectRaw("SUM(requested_quantity - ABS(quantity_change)) OVER ($groups) AS uncovered_quantity");
        } else {
            $ranked->selectRaw("SUM(quantity_change) OVER ($groups) AS total_quantity");
        }

        return DB::query()->fromSub($ranked, 'ranked')
            ->where('row_rank', 1)
            ->orderBy('medication_name')->orderBy('stock_unit')->orderBy('medication_id')
            ->get()
            ->map(fn ($row) => [
                'medication_id' => (int) $row->medication_id,
                'medication_name' => $row->medication_name,
                'medication_dosage' => $row->medication_dosage,
                'stock_unit' => $row->stock_unit,
                ...($deductions ? [
                    'deducted_quantity' => $this->decimal($row->deducted_quantity),
                    'uncovered_quantity' => $this->decimal($row->uncovered_quantity),
                ] : ['total_quantity' => $this->decimal($row->total_quantity)]),
                'movements' => (int) $row->movements,
            ])->all();
    }

    private function decimal(string|int|float $quantity): string
    {
        // MySQL sums DECIMAL exactly. SQLite uses numeric affinity and may return a float.
        return (string) BigDecimal::of((string) $quantity)->toScale(2, RoundingMode::HalfUp);
    }

    private function caseFoldFunction(): string
    {
        if (DB::getDriverName() === 'sqlite') {
            // SQLite's built-in LOWER only folds ASCII characters.
            DB::connection()->getReadPdo()->sqliteCreateFunction(
                'report_lower',
                fn (?string $text) => $text === null ? null : mb_strtolower($text),
                1,
                PDO::SQLITE_DETERMINISTIC,
            );

            return 'report_lower';
        }

        return 'LOWER';
    }
}
