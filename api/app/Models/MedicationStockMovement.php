<?php

namespace App\Models;

use App\Enums\StockMovementType;
use Illuminate\Database\Eloquent\Model;

class MedicationStockMovement extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'facility_id',
        'medication_id',
        'medication_name',
        'medication_dosage',
        'type',
        'quantity_before',
        'quantity_change',
        'quantity_after',
        'requested_quantity',
        'stock_unit',
        'previous_stock_unit',
        'lot_number',
        'expiration_date',
        'storage_location_id',
        'storage_location_name',
        'medication_schedule_id',
        'resident_name',
        'user_id',
        'user_name',
    ];

    protected function casts(): array
    {
        return [
            'type' => StockMovementType::class,
            'quantity_before' => 'decimal:2',
            'quantity_change' => 'decimal:2',
            'quantity_after' => 'decimal:2',
            'requested_quantity' => 'decimal:2',
            'expiration_date' => 'date',
        ];
    }
}
