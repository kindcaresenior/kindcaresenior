<?php

namespace App\Models;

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
        'route',
        'frequency_times',
        'start_date',
        'end_date',
        'instructions',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'frequency_times' => 'array',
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
