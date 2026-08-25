<?php

namespace Database\Factories;

use App\Models\NursingNote;
use App\Models\Resident;
use Illuminate\Database\Eloquent\Factories\Factory;

class NursingNoteFactory extends Factory
{
    public function definition(): array
    {
        return [
            'resident_id' => Resident::factory(),
            'author_id' => null,
            'note' => 'Observação de exemplo',
            'shift' => 'manhã',
            'recorded_at' => now(),
        ];
    }
}