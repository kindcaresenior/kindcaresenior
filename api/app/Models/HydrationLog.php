<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HydrationLog extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'resident_id',
        'logged_by_user_id',
        'amount_ml',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_ml' => 'integer',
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

    public function loggedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'logged_by_user_id');
    }
}
