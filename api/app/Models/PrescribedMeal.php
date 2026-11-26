<?php

namespace App\Models;

use App\Enums\MealType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PrescribedMeal extends Model
{
    use HasFactory;

    protected $fillable = [
        'nutritional_prescription_id',
        'meal_type',
        'scheduled_time',
        'caregiver_instructions',
    ];

    protected function casts(): array
    {
        return [
            'meal_type' => MealType::class,
        ];
    }

    public function nutritionalPrescription(): BelongsTo
    {
        return $this->belongsTo(NutritionalPrescription::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(PrescribedMealItem::class);
    }
}
