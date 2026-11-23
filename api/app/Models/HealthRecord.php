<?php

namespace App\Models;

use App\Enums\HealthRecordCategory;
use App\Enums\HealthRecordStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HealthRecord extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'resident_id',
        'author_id',
        'category',
        'condition',
        'description',
        'diagnosed_at',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'diagnosed_at' => 'date',
            'category' => HealthRecordCategory::class,
            'status' => HealthRecordStatus::class,
        ];
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
