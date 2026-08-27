<?php

namespace App\Models;

use App\Enums\MedicationForm;
use App\Enums\MedicationStatus;
use App\Models\Facility;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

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
        'status',
    ];

    protected function casts(): array
    {
        return [
            'stock_quantity' => 'decimal:2',
            'minimum_stock_threshold' => 'decimal:2',
            'form' => MedicationForm::class,
            'status' => MedicationStatus::class,
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    // TODO: hasMany(Prescription::class) — adicionado na TASK-202.
}
