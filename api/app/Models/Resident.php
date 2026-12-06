<?php

namespace App\Models;

use App\Enums\AnthropometricStatus;
use App\Enums\ResidentCareStatus;
use App\Enums\ResidentStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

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
        'discharged_at',
        'room',
        'wing_id',
        'status',
        'care_status',
        'photo_url',
        'emergency_contact_name',
        'emergency_contact_phone',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'admission_date' => 'date',
            'discharge_date' => 'date',
            'discharged_at' => 'datetime',
            'status' => ResidentStatus::class,
            'care_status' => ResidentCareStatus::class,
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function wing(): BelongsTo
    {
        return $this->belongsTo(Wing::class);
    }

    public function allergies(): BelongsToMany
    {
        return $this->belongsToMany(Allergy::class)
            ->withPivot(['severity', 'notes', 'identified_at'])
            ->withTimestamps()
            ->using(AllergyResident::class);
    }

    public function healthRecords(): HasMany
    {
        return $this->hasMany(HealthRecord::class);
    }

    public function nursingNotes(): HasMany
    {
        return $this->hasMany(NursingNote::class);
    }

    public function vitalSigns(): HasMany
    {
        return $this->hasMany(VitalSign::class);
    }

    public function anthropometricMeasurements(): HasMany
    {
        return $this->hasMany(AnthropometricMeasurement::class);
    }

    public function latestAnthropometricMeasurement(): HasOne
    {
        return $this->anthropometricMeasurements()->one()->ofMany(
            ['measured_at' => 'max', 'id' => 'max'],
            fn ($query) => $query->where('status', AnthropometricStatus::Valid->value),
        );
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class);
    }

    public function ingestionLogs(): HasMany
    {
        return $this->hasMany(MealIngestionLog::class);
    }

    public function hydrationLogs(): HasMany
    {
        return $this->hasMany(HydrationLog::class);
    }
}
