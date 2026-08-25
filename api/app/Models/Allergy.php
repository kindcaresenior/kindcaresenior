<?php

namespace App\Models;

use App\Models\Resident;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Allergy extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'category',
    ];

    public function residents(): BelongsToMany
    {
        return $this->belongsToMany(Resident::class)
            ->withPivot(['severity', 'notes'])
            ->withTimestamps()
            ->using(AllergyResident::class);
    }
}
