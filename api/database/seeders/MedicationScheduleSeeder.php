<?php

namespace Database\Seeders;

use App\Enums\MedicationScheduleStatus;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class MedicationScheduleSeeder extends Seeder
{
    public function run(): void
    {
        $activeResidents = Resident::where('status', 'active')->get();
        $medications = Medication::where('status', 'active')->get();
        
        if ($medications->isEmpty()) {
            return;
        }

        foreach ($activeResidents as $resident) {
            $residentMedications = $medications->random(min(3, $medications->count()));
            
            foreach ($residentMedications as $medication) {
                $prescription = Prescription::create([
                    'resident_id' => $resident->id,
                    'medication_id' => $medication->id,
                    'author_id' => 1,
                    'dosage' => '1 ' . (($medication->form instanceof \App\Enums\MedicationForm) ? $medication->form->value : 'comprimido'),
                    'route' => 'oral',
                    'frequency_type' => 'fixed',
                    'interval_hours' => 8,
                    'first_dose_time' => '08:00',
                    'start_date' => Carbon::today()->subDays(5)->toDateString(),
                    'status' => 'active',
                ]);

                $today = Carbon::today();
                $scheduleTypes = ['pending', 'late', 'administered'];
                $selectedType = $scheduleTypes[array_rand($scheduleTypes)];

                switch ($selectedType) {
                    case 'pending':
                        MedicationSchedule::create([
                            'prescription_id' => $prescription->id,
                            'resident_id' => $resident->id,
                            'medication_id' => $medication->id,
                            'scheduled_at' => $today->setTime(rand(8, 18), 0),
                            'status' => MedicationScheduleStatus::Pending->value,
                        ]);
                        break;
                    
                    case 'late':
                        MedicationSchedule::create([
                            'prescription_id' => $prescription->id,
                            'resident_id' => $resident->id,
                            'medication_id' => $medication->id,
                            'scheduled_at' => $today->subHours(rand(1, 4))->setTime(rand(6, 18), 0),
                            'status' => MedicationScheduleStatus::Late->value,
                        ]);
                        break;
                    
                    case 'administered':
                        MedicationSchedule::create([
                            'prescription_id' => $prescription->id,
                            'resident_id' => $resident->id,
                            'medication_id' => $medication->id,
                            'scheduled_at' => $today->subHours(rand(1, 8))->setTime(rand(6, 18), 0),
                            'status' => MedicationScheduleStatus::Administered->value,
                            'administered_at' => now()->subHours(rand(1, 8)),
                        ]);
                        break;
                }
            }
        }
    }
}