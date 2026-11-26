<?php

namespace Database\Factories;

use App\Enums\EmergencyContactType;
use App\Enums\SosPriority;
use App\Models\EmergencyContact;
use App\Models\Facility;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EmergencyContact>
 */
class EmergencyContactFactory extends Factory
{
    protected $model = EmergencyContact::class;

    public function definition(): array
    {
        return [
            'facility_id' => Facility::factory(),
            'type' => EmergencyContactType::Ambulance,
            'name' => fake()->company(),
            'phone' => '192',
            'whatsapp' => null,
            'same_as_phone' => false,
            'sos_priority' => SosPriority::Immediate,
        ];
    }

    public function onCallDoctor(): static
    {
        return $this->state(fn () => [
            'type' => EmergencyContactType::OnCallDoctor,
            'name' => fake()->name(),
            'crm' => '142.890/SP',
            'medical_specialty' => 'Geriatrics',
            'phone' => '11987654321',
            'whatsapp' => '11987654321',
            'same_as_phone' => true,
        ]);
    }
}
