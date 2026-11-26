<?php

namespace App\Models;

use App\Enums\EmergencyContactType;
use App\Enums\SosPriority;
use Database\Factories\EmergencyContactFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class EmergencyContact extends Model
{
    /** @use HasFactory<EmergencyContactFactory> */
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'facility_id',
        'type',
        'name',
        'crm',
        'medical_specialty',
        'phone',
        'whatsapp',
        'same_as_phone',
        'resident_id',
        'sos_priority',
        'email',
        'response_time_notes',
        'contract_notes',
        'operational_notes',
    ];

    protected function casts(): array
    {
        return [
            'type' => EmergencyContactType::class,
            'sos_priority' => SosPriority::class,
            'same_as_phone' => 'boolean',
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function resident(): BelongsTo
    {
        return $this->belongsTo(Resident::class);
    }

    public function onCallShifts(): HasMany
    {
        return $this->hasMany(OnCallShift::class);
    }

    /** Whether this contact is on a shift running now or scheduled for later. */
    public function hasCurrentOrUpcomingShifts(): bool
    {
        return $this->onCallShifts()
            ->where('ends_at', '>', OnCallShift::localTime(now()))
            ->exists();
    }
}
