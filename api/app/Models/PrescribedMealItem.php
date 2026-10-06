<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PrescribedMealItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'prescribed_meal_id',
        'item_description',
        'preparation_notes',
        'is_substitution',
    ];

    protected function casts(): array
    {
        return [
            'is_substitution' => 'boolean',
        ];
    }

    public function prescribedMeal(): BelongsTo
    {
        return $this->belongsTo(PrescribedMeal::class);
    }
}
