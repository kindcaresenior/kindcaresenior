<?php

namespace App\Models;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Medication extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'name',
        'active_ingredient',
        'form',
        'stock_quantity',
        'stock_unit',
        'minimum_stock_threshold',
        'dosage',
        'storage_conditions',
        'storage_location_id',
        'lot_number',
        'expiration_date',
        'prescription_type',
        'instructions',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'stock_quantity' => 'decimal:2',
            'minimum_stock_threshold' => 'decimal:2',
            'expiration_date' => 'date',
            'form' => MedicationForm::class,
            'status' => MedicationStatus::class,
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function storageLocation(): BelongsTo
    {
        return $this->belongsTo(StorageLocation::class);
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class);
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(MedicationSchedule::class);
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(MedicationStockMovement::class);
    }

    /**
     * Whether any prescription (including soft-deleted ones) or medication
     * schedule still references this medication.
     */
    public function hasAssociations(): bool
    {
        return $this->prescriptions()->withTrashed()->exists()
            || $this->schedules()->exists();
    }
}
