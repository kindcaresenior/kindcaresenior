<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            $medications = DB::table('medications')->whereNull('deleted_at');

            // Acquire the locks before reading the cutoff or taking a consistent snapshot.
            (clone $medications)->orderBy('id')->lockForUpdate()->pluck('id');

            $existingCutoff = DB::table('medication_stock_movements')
                ->where('type', 'opening_balance')
                ->min('created_at');
            $cutoff = $existingCutoff ?? now()->toDateTimeString();

            $medications
                ->when($existingCutoff !== null, fn ($query) => $query->where('medications.created_at', '<=', $cutoff))
                ->whereNotExists(fn ($query) => $query->selectRaw('1')
                    ->from('medication_stock_movements')
                    ->whereColumn('medication_stock_movements.medication_id', 'medications.id')
                    ->where('type', 'opening_balance'))
                ->chunkById(500, function (Collection $batch) use ($cutoff) {
                    DB::table('medication_stock_movements')->insert($batch->map(fn ($medication) => [
                        'facility_id' => $medication->facility_id,
                        'medication_id' => $medication->id,
                        'medication_name' => $medication->name,
                        'medication_dosage' => $medication->dosage,
                        'type' => 'opening_balance',
                        'quantity_before' => '0.00',
                        'quantity_change' => $medication->stock_quantity,
                        'quantity_after' => $medication->stock_quantity,
                        'stock_unit' => $medication->stock_unit,
                        'created_at' => $cutoff,
                    ])->all());
                });
        });
    }

    public function down(): void
    {
        // Keep the captured balances on data migration rollback.
    }
};
