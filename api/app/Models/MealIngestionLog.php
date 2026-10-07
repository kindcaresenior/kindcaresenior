<?php

namespace App\Models;

use App\Enums\IngestionStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class MealIngestionLog extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'resident_id',
        'prescribed_meal_id',
        'logged_by_user_id',
        'ingestion_status',
        'notes',
        'has_incident',
        'incident_type',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'ingestion_status' => IngestionStatus::class,
            'has_incident' => 'boolean',
            'recorded_at' => 'datetime',
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function prescribedMeal(): BelongsTo
    {
        return $this->belongsTo(PrescribedMeal::class);
    }

    public function loggedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'logged_by_user_id');
    }
}
