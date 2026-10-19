<?php

namespace Database\Seeders;

use App\Enums\Shift;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Seeder;

class NursingNoteSeeder extends Seeder
{
    public function run(): void
    {
        $notes = [
            'Paciente apresenta melhora na condição geral.',
            'Tomou todas as medicamentos conforme escala.',
            'Verificação de pressão arterial normal.',
            'Refeições adaptadas sendo servidas.',
            'Paciente cooperativa para exercícios físicos.',
            'Nível de consciência estáável.',
            'Temperatura corporal normal.',
            'Fisioterapia recomendada para o próximo mês.',
            'Revisar medicações antes do jantar.',
            'Plano de cuidados atualizado com sucesso.',
        ];

        $activeResidents = Resident::where('status', 'active')->get();
        $userIds = User::query()->pluck('id');

        if ($activeResidents->isEmpty() || $userIds->isEmpty()) {
            return;
        }

        foreach ($activeResidents as $resident) {
            $noteCount = rand(1, 4);

            for ($i = 0; $i < $noteCount; $i++) {
                NursingNote::create([
                    'resident_id' => $resident->id,
                    'author_id' => $userIds->random(),
                    'note' => $notes[array_rand($notes)],
                    'shift' => Shift::values()[array_rand(Shift::values())],
                    'recorded_at' => now()->subMinutes(rand(5, 1440)),
                ]);
            }
        }
    }
}
