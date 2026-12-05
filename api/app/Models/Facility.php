<?php

namespace App\Models;

use App\Enums\FacilityUnitType;
use Database\Factories\FacilityFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Facility extends Model
{
    /** @use HasFactory<FacilityFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'cnpj',
        'address',
        'city',
        'state',
        'zip',
        'phone',
        'email',
        'unit_type',
        'legal_name',
        'health_license',
        'tax_registration',
        'address_complement',
        'neighborhood',
        'whatsapp',
        'technical_manager',
        'bed_capacity',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function residents(): HasMany
    {
        return $this->hasMany(Resident::class);
    }

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }

    /**
     * Facilities still in operation. A closed facility keeps its record for the
     * history, so this is applied explicitly by operational queries instead of
     * a global scope that would hide it from relations.
     */
    public function scopeOperational(Builder $query): void
    {
        $query->whereNull('closed_at');
    }

    public function isClosed(): bool
    {
        return $this->closed_at !== null;
    }

    protected function casts(): array
    {
        return [
            'closed_at' => 'datetime',
            'unit_type' => FacilityUnitType::class,
            'bed_capacity' => 'integer',
        ];
    }
}
