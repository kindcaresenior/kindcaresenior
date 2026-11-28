<?php

namespace App\Models;

use Database\Factories\StorageLocationFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $facility_id
 * @property string $name
 * @property string $code
 * @property string|null $description
 * @property string $icon
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
class StorageLocation extends Model
{
    /** @use HasFactory<StorageLocationFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'name',
        'code',
        'description',
        'icon',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function medications(): HasMany
    {
        return $this->hasMany(Medication::class, 'storage_location_id');
    }

    /** Non-deleted medications of the same facility linked to the location. */
    public function scopeWithLinkedMedicationsCount(Builder $query): void
    {
        $query->withCount(['medications as linked_medications_count' => fn ($medications) => $medications
            ->whereColumn('medications.facility_id', 'storage_locations.facility_id')]);
    }

    public function loadLinkedMedicationsCount(): static
    {
        return $this->loadCount(['medications as linked_medications_count' => fn ($medications) => $medications
            ->where('medications.facility_id', $this->facility_id)]);
    }
}
