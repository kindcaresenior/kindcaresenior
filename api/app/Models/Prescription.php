<?php

namespace App\Models;

use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionRoute;
use App\Enums\PrescriptionStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Prescription extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'resident_id',
        'medication_id',
        'author_id',
        'prescribing_doctor',
        'dosage',
        'dose_quantity',
        'route',
        'frequency_type',
        'interval_hours',
        'first_dose_time',
        'start_date',
        'end_date',
        'instructions',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'frequency_times' => 'array',
            'frequency_type' => PrescriptionFrequencyType::class,
            'dose_quantity' => 'decimal:2',
            'interval_hours' => 'integer',
            'start_date' => 'date',
            'end_date' => 'date',
            'route' => PrescriptionRoute::class,
            'status' => PrescriptionStatus::class,
        ];
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function medication(): BelongsTo
    {
        return $this->belongsTo(Medication::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
