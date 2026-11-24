<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class VitalSign extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'resident_id',
        'nursing_note_id',
        'recorded_by',
        'measured_at',
        'systolic_pressure',
        'diastolic_pressure',
        'heart_rate',
        'temperature',
        'oxygen_saturation',
        'respiratory_rate',
        'blood_glucose',
    ];

    protected function casts(): array
    {
        return [
            'measured_at' => 'datetime',
            'temperature' => 'decimal:1',
        ];
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function nursingNote(): BelongsTo
    {
        return $this->belongsTo(NursingNote::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
