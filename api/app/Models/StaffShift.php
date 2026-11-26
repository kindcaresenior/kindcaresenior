<?php

namespace App\Models;

use App\Enums\ShiftBlockType;
use Database\Factories\StaffShiftFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class StaffShift extends Model
{
    /** @use HasFactory<StaffShiftFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'user_id',
        'day_of_week',
        'week_index',
        'start_time',
        'end_time',
        'block_type',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'day_of_week' => 'integer',
            'week_index' => 'integer',
            'block_type' => ShiftBlockType::class,
            'is_active' => 'boolean',
        ];
    }

    /** Always persisted as `H:i:s`, whatever the database driver. */
    protected function startTime(): Attribute
    {
        return Attribute::set(fn (string $value) => self::normalizeTime($value));
    }

    protected function endTime(): Attribute
    {
        return Attribute::set(fn (string $value) => self::normalizeTime($value));
    }

    private static function normalizeTime(string $value): string
    {
        return strlen($value) === 5 ? "{$value}:00" : $value;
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
