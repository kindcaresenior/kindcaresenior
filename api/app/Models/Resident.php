<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Resident extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'name',
        'birth_date',
        'cpf',
        'admission_date',
        'discharge_date',
        'room',
        'status',
        'emergency_contact_name',
        'emergency_contact_phone',
    ];

    protected $casts = [
        'birth_date' => 'date',
        'admission_date' => 'date',
        'discharge_date' => 'date',
    ];

    protected $dates = [
        'birth_date',
        'admission_date',
        'discharge_date',
    ];
}
