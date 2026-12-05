<?php

namespace App\Models;

use App\Enums\EmployeePositionCode;
use App\Enums\Status;
use Database\Factories\EmployeePositionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EmployeePosition extends Model
{
    /** @use HasFactory<EmployeePositionFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'code',
        'description',
        'status',
    ];

    public function employees(): HasMany
    {
        return $this->hasMany(Employee::class);
    }

    protected function casts(): array
    {
        return [
            'code' => EmployeePositionCode::class,
            'status' => Status::class,
        ];
    }
}
