<?php

namespace App\Models;

use App\Support\StaffCycle;
use Carbon\Carbon;
use Database\Factories\StaffScheduleCycleFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StaffScheduleCycle extends Model
{
    /** @use HasFactory<StaffScheduleCycleFactory> */
    use HasFactory;

    protected $fillable = [
        'facility_id',
        'user_id',
        'cycle_weeks',
        'anchor_date',
    ];

    protected function casts(): array
    {
        return [
            'cycle_weeks' => 'integer',
            'anchor_date' => 'date',
        ];
    }

    /** Always stored as the Sunday that starts the anchor week. */
    protected function anchorDate(): Attribute
    {
        return Attribute::set(
            fn (mixed $value) => $value === null
                ? null
                : StaffCycle::weekStart(Carbon::parse($value))->toDateString()
        );
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
