<?php

use App\Enums\StockMovementType;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationStockMovement;
use Illuminate\Support\Facades\DB;

it('takes one opening balance for each existing medication, including zero balances', function () {
    $this->travelTo(now()->startOfSecond());
    $facility = Facility::factory()->create();
    $other = Facility::factory()->create();
    $stocked = Medication::factory()->for($facility)->create([
        'name' => 'Opening medication',
        'dosage' => '25 mg',
        'stock_quantity' => '12.34',
        'stock_unit' => 'tablet',
    ]);
    $empty = Medication::factory()->for($other)->create(['stock_quantity' => 0]);
    $deleted = Medication::factory()->for($facility)->create();
    $deleted->delete();

    $migration = require database_path('migrations/2026_11_28_000002_backfill_medication_stock_opening_balances.php');
    $migration->up();

    $movements = MedicationStockMovement::query()->orderBy('medication_id')->get();
    expect($movements->pluck('medication_id')->all())->toBe([$stocked->id, $empty->id])
        ->and($movements->pluck('type')->all())->toBe([StockMovementType::OpeningBalance, StockMovementType::OpeningBalance])
        ->and($movements->pluck('created_at')->map->toDateTimeString()->unique()->values()->all())->toBe([now()->toDateTimeString()])
        ->and($movements->pluck('quantity_before')->all())->toBe(['0.00', '0.00'])
        ->and($movements->pluck('quantity_change')->all())->toBe(['12.34', '0.00'])
        ->and($movements->pluck('quantity_after')->all())->toBe(['12.34', '0.00'])
        ->and($movements->pluck('user_id')->all())->toBe([null, null])
        ->and($movements->pluck('user_name')->all())->toBe([null, null])
        ->and($movements[0]->medication_name)->toBe('Opening medication')
        ->and($movements[0]->medication_dosage)->toBe('25 mg')
        ->and($movements[0]->stock_unit)->toBe('tablet')
        ->and($movements->pluck('facility_id')->all())->toBe([$facility->id, $other->id]);

    $this->travel(1)->second();
    $later = Medication::factory()->for($facility)->create();
    $migration->up();

    expect(MedicationStockMovement::count())->toBe(2)
        ->and($later->stockMovements()->exists())->toBeFalse();
});

it('fills missing opening balances at the original cutoff without altering existing movements', function () {
    $this->travelTo(now()->startOfSecond());
    $facility = Facility::factory()->create();
    $first = Medication::factory()->for($facility)->create(['stock_quantity' => '10.00']);
    $second = Medication::factory()->for($facility)->create(['stock_quantity' => '20.50']);
    $cutoff = now()->toDateTimeString();
    $initial = [
        'facility_id' => $first->facility_id,
        'medication_id' => $first->id,
        'medication_name' => $first->name,
        'medication_dosage' => $first->dosage,
        'type' => 'opening_balance',
        'quantity_before' => '0.00',
        'quantity_change' => '10.00',
        'quantity_after' => '10.00',
        'stock_unit' => $first->stock_unit,
        'created_at' => $cutoff,
    ];
    DB::table('medication_stock_movements')->insert($initial);
    $first->update(['stock_quantity' => 12]);

    $this->travel(1)->minute();
    $migration = require database_path('migrations/2026_11_28_000002_backfill_medication_stock_opening_balances.php');
    $migration->up();
    $migration->up();

    expect(MedicationStockMovement::count())->toBe(2)
        ->and($first->stockMovements()->sole()->quantity_after)->toBe('10.00')
        ->and($second->stockMovements()->sole()->quantity_after)->toBe('20.50')
        ->and($second->stockMovements()->sole()->created_at->toDateTimeString())->toBe($cutoff);
});
