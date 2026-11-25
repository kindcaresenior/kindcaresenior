<?php

namespace App\Models;

use App\Enums\AnthropometricStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use LogicException;

class AnthropometricMeasurement extends Model
{
    protected $fillable = [
        'resident_id',
        'recorded_by',
        'measured_at',
        'weight_kg',
        'height_cm',
        'bmi',
        'is_estimated',
        'notes',
    ];

    protected $attributes = [
        'status' => AnthropometricStatus::Valid->value,
        'is_estimated' => false,
    ];

    protected function casts(): array
    {
        return [
            'measured_at' => 'datetime',
            'weight_kg' => 'decimal:1',
            'height_cm' => 'decimal:1',
            'bmi' => 'decimal:1',
            'is_estimated' => 'boolean',
            'status' => AnthropometricStatus::class,
            'invalidated_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $measurement): void {
            if ($measurement->status !== AnthropometricStatus::Valid
                || $measurement->invalidated_at !== null
                || $measurement->invalidated_by !== null
                || $measurement->invalidation_reason !== null) {
                throw new LogicException('Anthropometric measurements must be created as valid.');
            }
        });

        static::updating(function (self $measurement): void {
            $dirty = $measurement->getDirty();
            $invalidationFields = ['status', 'invalidated_at', 'invalidated_by', 'invalidation_reason'];

            if ($measurement->getRawOriginal('status') !== AnthropometricStatus::Valid->value
                || ($dirty['status'] ?? null) !== AnthropometricStatus::EnteredInError->value
                || array_diff($invalidationFields, array_keys($dirty)) !== []
                || array_diff(array_keys($dirty), [...$invalidationFields, 'updated_at']) !== []
                || $measurement->invalidated_at === null
                || $measurement->invalidated_by === null
                || blank($measurement->invalidation_reason)) {
                throw new LogicException('Anthropometric measurements can only be marked as entered in error with complete invalidation details.');
            }
        });

        static::deleting(function (): never {
            throw new LogicException('Anthropometric measurements cannot be deleted.');
        });
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by')->withTrashed();
    }

    public function invalidator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invalidated_by')->withTrashed();
    }

    public function replaces(): BelongsTo
    {
        return $this->belongsTo(self::class, 'replaces_id');
    }

    public function replacedBy(): HasOne
    {
        return $this->hasOne(self::class, 'replaces_id');
    }
}
