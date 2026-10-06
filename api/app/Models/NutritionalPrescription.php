<?php

namespace App\Models;

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\ThickeningLevel;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class NutritionalPrescription extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'resident_id',
        'dietitian_id',
        'diet_type',
        'route',
        'thickening_level',
        'caloric_target_kcal',
        'hydration_target_ml',
        'valid_from',
        'valid_until',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'diet_type' => DietType::class,
            'route' => AdministrationRoute::class,
            'thickening_level' => ThickeningLevel::class,
            'caloric_target_kcal' => 'integer',
            'hydration_target_ml' => 'integer',
            'valid_from' => 'datetime',
            'valid_until' => 'datetime',
            'is_active' => 'boolean',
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

    public function dietitian(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dietitian_id');
    }

    public function prescribedMeals(): HasMany
    {
        return $this->hasMany(PrescribedMeal::class);
    }
}
