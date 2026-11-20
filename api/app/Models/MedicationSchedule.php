<?php

namespace App\Models;

use App\Enums\MedicationScheduleStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MedicationSchedule extends Model
{
    use HasFactory;

    protected $fillable = [
        'prescription_id',
        'resident_id',
        'medication_id',
        'dose_quantity',
        'scheduled_at',
        'status',
        'administered_at',
        'administered_by',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'dose_quantity' => 'decimal:2',
            'scheduled_at' => 'datetime',
            'administered_at' => 'datetime',
            'status' => MedicationScheduleStatus::class,
        ];
    }

    public function prescription(): BelongsTo
    {
        return $this->belongsTo(Prescription::class);
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function medication(): BelongsTo
    {
        return $this->belongsTo(Medication::class);
    }

    public function administeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'administered_by');
    }
}
