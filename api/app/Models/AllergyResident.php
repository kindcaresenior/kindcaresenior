<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

class AllergyResident extends Pivot
{
    protected $table = 'allergy_resident';

    public $incrementing = true;

    protected $fillable = [
        'resident_id',
        'allergy_id',
        'severity',
        'notes',
        'identified_at',
    ];

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function allergy(): BelongsTo
    {
        return $this->belongsTo(Allergy::class);
    }
}
