<?php

namespace App\Services\Reports;

use App\Models\Medication;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/**
 * Stock position & alerts report (TASK-312).
 *
 * There is no stock movement table in the schema, so this is a snapshot of the
 * current `medications` rows — never an ANVISA/SNGPC ledger. Soft-deleted
 * medications are excluded by the model's global scope. `from`/`to` do not
 * filter anything here; they only feed validation and the CSV filename.
 */
class StockReportService
{
    /** prescription_type values that require a controlled prescription. */
    private const CONTROLLED_TYPES = ['special_control', 'psychotropic', 'narcotic'];

    public function build(int $facilityId, Carbon $today, array $filters = []): array
    {
        $medications = Medication::query()
            ->where('facility_id', $facilityId)
            ->get()
            ->map(fn (Medication $medication) => $this->row($medication, $today));

        return [
            'generated_at' => now()->toIso8601String(),
            'summary' => $this->summary($medications, $today),
            'rows' => $this->applyFilters($medications, $filters, $today)->all(),
        ];
    }

    /** CSV rows follow the task contract; headers are English. */
    public function csvRows(int $facilityId, Carbon $today, array $filters = []): iterable
    {
        return Medication::query()
            ->where('facility_id', $facilityId)
            ->orderBy('id')
            ->lazy()
            ->map(fn (Medication $medication) => $this->row($medication, $today))
            ->when(
                ! empty($filters['below_minimum']),
                fn ($rows) => $rows->filter(fn (array $row) => $row['stock_level'] !== 'regular'),
            )
            ->when(
                ! empty($filters['controlled']),
                fn ($rows) => $rows->filter(fn (array $row) => $row['controlled']),
            )
            ->when(
                isset($filters['expiring_in_days']),
                fn ($rows) => $rows->filter(
                    fn (array $row) => $row['days_to_expire'] !== null
                        && $row['days_to_expire'] <= (int) $filters['expiring_in_days'],
                ),
            )
            ->when(
                ! empty($filters['search']),
                fn ($rows) => $rows->filter(fn (array $row) => $this->matchesSearch($row, (string) $filters['search'])),
            )
            ->sortBy([['stock_level_sort', 'asc'], ['name', 'asc']])
            ->map(fn (array $row) => [
                $row['medication_id'],
                $row['name'],
                $row['active_ingredient'],
                $row['form'],
                $row['stock_quantity'],
                $row['stock_unit'],
                $row['minimum_stock_threshold'],
                $row['stock_level'],
                $row['lot_number'],
                $row['expiration_date'],
                $row['days_to_expire'],
                $row['controlled'],
                $row['prescription_type'],
                $row['status'],
            ]);
    }

    private function row(Medication $medication, Carbon $today): array
    {
        $stockLevel = $this->stockLevel($medication);
        $expirationDate = $medication->expiration_date;

        return [
            'medication_id' => $medication->id,
            'name' => $medication->name,
            'active_ingredient' => $medication->active_ingredient,
            'form' => $medication->form,
            'stock_quantity' => (float) $medication->stock_quantity,
            'stock_unit' => $medication->stock_unit,
            'minimum_stock_threshold' => (float) $medication->minimum_stock_threshold,
            'stock_level' => $stockLevel,
            'stock_level_sort' => ['out' => 0, 'low' => 1, 'regular' => 2][$stockLevel],
            'lot_number' => $medication->lot_number,
            'expiration_date' => $expirationDate?->toDateString(),
            'days_to_expire' => $this->daysToExpire($expirationDate, $today),
            'prescription_type' => $medication->prescription_type,
            'controlled' => $this->isControlled($medication),
            'storage_conditions' => $medication->storage_conditions,
            'status' => $medication->status?->value,
        ];
    }

    /** @param  Collection<int, array>  $medications */
    private function summary($medications, Carbon $today): array
    {
        return [
            'total_items' => $medications->count(),
            'active_items' => $medications
                ->filter(fn (array $row) => $row['status'] === 'active')
                ->count(),
            'below_minimum' => $medications
                ->filter(fn (array $row) => $row['stock_level'] !== 'regular')
                ->count(),
            'out_of_stock' => $medications
                ->filter(fn (array $row) => $row['stock_level'] === 'out')
                ->count(),
            'expiring_in_90_days' => $medications
                ->filter(fn (array $row) => $row['days_to_expire'] !== null
                    && $row['days_to_expire'] >= 0
                    && $row['days_to_expire'] <= 90)
                ->count(),
            'expired' => $medications
                ->filter(fn (array $row) => $row['days_to_expire'] !== null && $row['days_to_expire'] < 0)
                ->count(),
            'controlled' => $medications
                ->filter(fn (array $row) => $row['controlled'])
                ->count(),
        ];
    }

    /** @param  Collection<int, array>  $medications */
    private function applyFilters($medications, array $filters, Carbon $today)
    {
        return $medications
            ->when(
                ! empty($filters['below_minimum']),
                fn ($rows) => $rows->filter(fn (array $row) => $row['stock_level'] !== 'regular'),
            )
            ->when(
                ! empty($filters['controlled']),
                fn ($rows) => $rows->filter(fn (array $row) => $row['controlled']),
            )
            ->when(
                isset($filters['expiring_in_days']),
                fn ($rows) => $rows->filter(
                    fn (array $row) => $row['days_to_expire'] !== null
                        && $row['days_to_expire'] <= (int) $filters['expiring_in_days'],
                ),
            )
            ->when(
                ! empty($filters['search']),
                fn ($rows) => $rows->filter(fn (array $row) => $this->matchesSearch($row, (string) $filters['search'])),
            )
            ->sort(fn (array $a, array $b) => [$a['stock_level_sort'], $a['name']] <=> [$b['stock_level_sort'], $b['name']])
            ->values();
    }

    private function matchesSearch(array $row, string $search): bool
    {
        $needle = mb_strtolower($search);

        foreach (['name', 'active_ingredient', 'lot_number'] as $field) {
            $haystack = $row[$field];

            if ($haystack !== null && mb_stripos((string) $haystack, $needle) !== false) {
                return true;
            }
        }

        return false;
    }

    private function stockLevel(Medication $medication): string
    {
        $quantity = (float) $medication->stock_quantity;
        $threshold = (float) $medication->minimum_stock_threshold;

        if ($quantity <= 0) {
            return 'out';
        }

        if ($quantity <= $threshold) {
            return 'low';
        }

        return 'regular';
    }

    private function isControlled(Medication $medication): bool
    {
        return in_array($medication->prescription_type, self::CONTROLLED_TYPES, true);
    }

    private function daysToExpire(?Carbon $expirationDate, Carbon $today): ?int
    {
        if ($expirationDate === null) {
            return null;
        }

        $days = (int) round($today->diffInDays($expirationDate, absolute: true));

        return $expirationDate->lessThan($today) ? -$days : $days;
    }
}
