<?php

namespace App\Models;

use App\Enums\FacilityUnitType;
use App\Enums\Status;
use Database\Factories\FacilityFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Facility extends Model
{
    /** @use HasFactory<FacilityFactory> */
    use HasFactory, SoftDeletes;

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
        'status',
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

    protected function casts(): array
    {
        return [
            'status' => Status::class,
            'unit_type' => FacilityUnitType::class,
            'bed_capacity' => 'integer',
        ];
    }
}
