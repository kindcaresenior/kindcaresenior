<?php

namespace App\Models;

use App\Enums\Status;
use Database\Factories\EmployeeFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Employee extends Model
{
    /** @use HasFactory<EmployeeFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'user_id',
        'name',
        'email',
        'cpf',
        'phone',
        'birth_date',
        'admission_date',
        'position_id',
        'status',
        'registry',
        'wing_id',
        'photo_url',
    ];

    protected $hidden = [
        'password',
    ];

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function position(): BelongsTo
    {
        return $this->belongsTo(EmployeePosition::class, 'position_id');
    }

    public function wing(): BelongsTo
    {
        return $this->belongsTo(Wing::class);
    }

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'admission_date' => 'date',
            'status' => Status::class,
        ];
    }
}
