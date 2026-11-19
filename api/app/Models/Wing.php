<?php

namespace App\Models;

use App\Enums\Status;
use App\Enums\WingType;
use Database\Factories\WingFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Wing extends Model
{
    /** @use HasFactory<WingFactory> */
    use HasFactory;

    protected $fillable = [
        'facility_id',
        'name',
        'description',
        'floor',
        'type',
        'status',
    ];

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }

    public function residents(): HasMany
    {
        return $this->hasMany(Resident::class);
    }

    protected function casts(): array
    {
        return [
            'type' => WingType::class,
            'status' => Status::class,
        ];
    }
}
