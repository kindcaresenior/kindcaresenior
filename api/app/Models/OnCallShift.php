<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\OnCallShiftFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class OnCallShift extends Model
{
    /** @use HasFactory<OnCallShiftFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'emergency_contact_id',
        'user_id',
        'starts_at',
        'ends_at',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    /**
     * `starts_at`/`ends_at` hold the facility's wall-clock time, so an instant
     * must be converted to that timezone before being compared with them.
     */
    public static function localTime(CarbonInterface $at): string
    {
        return $at->toImmutable()
            ->setTimezone(config('app.on_call_timezone'))
            ->format('Y-m-d H:i:s');
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Includes deleted contacts, so past shifts stay readable. */
    public function emergencyContact(): BelongsTo
    {
        return $this->belongsTo(EmergencyContact::class)->withTrashed();
    }
}
