<?php

namespace App\Models;

use App\Enums\Shift;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class NursingNote extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'resident_id',
        'author_id',
        'note',
        'shift',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'recorded_at' => 'datetime',
            'shift' => Shift::class,
        ];
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function scopeForReportPeriod(Builder $query, int $facilityId, DateTimeInterface $startUtc, DateTimeInterface $endUtc): Builder
    {
        return $query->whereHas('resident', fn (Builder $resident) => $resident->where('facility_id', $facilityId))
            ->where('recorded_at', '>=', $startUtc)
            ->where('recorded_at', '<', $endUtc);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function vitalSign(): HasOne
    {
        return $this->hasOne(VitalSign::class);
    }

    public function vitalSignsStatus(): string
    {
        $vital = $this->vitalSign;

        return $vital === null ? 'none' : ($vital->trashed() ? 'removed' : 'recorded');
    }
}
