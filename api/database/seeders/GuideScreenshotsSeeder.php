<?php

namespace Database\Seeders;

use App\Enums\EmergencyContactType;
use App\Enums\EmployeePositionCode;
use App\Enums\HealthRecordCategory;
use App\Enums\MedicationScheduleStatus;
use App\Enums\MedicationStatus;
use App\Enums\PrescriptionFrequencyType;
use App\Enums\PrescriptionStatus;
use App\Enums\ResidentStatus;
use App\Enums\ShiftBlockType;
use App\Enums\SosPriority;
use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\Allergy;
use App\Models\AnthropometricMeasurement;
use App\Models\EmergencyContact;
use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\Facility;
use App\Models\HealthRecord;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\MedicationStockAlert;
use App\Models\NursingNote;
use App\Models\OnCallShift;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\StaffShift;
use App\Models\StorageLocation;
use App\Models\User;
use App\Models\VitalSign;
use App\Models\Wing;
use App\Services\MedicationScheduleGenerator;
use App\Services\PrescriptionFrequencyCalculator;
use App\Services\TermsService;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

/**
 * Fictitious records shown in the user guide screenshots (TASK-755b).
 *
 * Only `web/scripts/guide-screenshots.mjs` runs this, on the database it
 * creates and removes. It replaces demo records, so any other database is refused.
 */
class GuideScreenshotsSeeder extends Seeder
{
    public const DATABASE = 'guide_screenshots';

    private const FIRST_NAMES = [
        'Maria', 'José', 'Antônia', 'Francisco', 'Helena', 'Benedito', 'Tereza', 'Sebastião', 'Lúcia', 'Geraldo',
        'Neusa', 'Osvaldo', 'Aparecida', 'Waldemar', 'Dirce', 'Nelson', 'Zilda', 'Armando', 'Iracema', 'Orlando',
        'Odete', 'Rubens', 'Cecília', 'Alcides', 'Yolanda', 'Milton',
    ];

    private const LAST_NAMES = [
        'Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Ferreira', 'Gomes', 'Lima', 'Moreira', 'Nogueira', 'Pereira',
    ];

    private const NOTES = [
        'Passou bem o turno e participou da atividade em grupo.',
        'Aceitou bem o almoço e caminhou no jardim com acompanhamento.',
        'Dormiu durante toda a noite, sem queixas.',
        'Recebeu visita da família à tarde e conversou bastante.',
        'Banho e troca de curativo realizados sem intercorrências.',
    ];

    /** Name, role, position and council registry of the staff. */
    private const STAFF = [
        ['Renata Carvalho', UserRole::HeadNurse, EmployeePositionCode::Nurse, 'COREN-SP 000001'],
        ['Paulo Ribeiro', UserRole::Nurse, EmployeePositionCode::Nurse, 'COREN-SP 000002'],
        ['Camila Rocha', UserRole::Caregiver, EmployeePositionCode::Caregiver, null],
        ['Diego Martins', UserRole::Caregiver, EmployeePositionCode::Caregiver, null],
        ['Larissa Teixeira', UserRole::Caregiver, EmployeePositionCode::Caregiver, null],
        ['Beatriz Campos', UserRole::Nutritionist, EmployeePositionCode::Nutritionist, 'CRN-3 00001'],
        ['Marcos Azevedo', UserRole::Doctor, EmployeePositionCode::Doctor, 'CRM-SP 000001'],
        ['Sônia Batista', UserRole::Kitchen, null, null],
    ];

    public function run(): void
    {
        if (DB::connection()->getDatabaseName() !== self::DATABASE) {
            throw new RuntimeException('GuideScreenshotsSeeder only runs on the disposable database "'.self::DATABASE.'".');
        }

        // Keeps most of the demo data equal between runs.
        mt_srand(755);
        fake()->seed(755);

        $this->call(DatabaseSeeder::class);

        Allergy::where('name', 'Polen')->update(['name' => 'Pólen']);
        $facility = Facility::firstOrFail();
        $facility->update([
            'name' => 'Residencial Jardim das Acácias',
            'cnpj' => '11222333000181',
            'address' => 'Rua das Acácias, 100',
            'neighborhood' => 'Jardim Primavera',
            'phone' => '(11) 90000-0000',
            'email' => 'contato@example.com',
            'bed_capacity' => 60,
        ]);
        User::firstOrFail()->update(['name' => 'Ana Paula Moraes', ...User::completedPasswordAttributes()]);

        $staff = $this->seedStaff($facility);
        $this->renameResidents();
        $this->adjustPharmacy();

        $this->call(DashboardDataSeeder::class);

        $this->renameResidents();
        $this->rewriteRecords($staff);
        $this->seedPrescriptions($staff);
        $this->seedStaffShifts($facility, $staff);
        $this->seedEmergency($facility);

        $this->call(AuditLogSeeder::class);

        // The screenshots show the app, also once the Terms are final.
        User::query()->each(fn (User $user) => app(TermsService::class)->acceptCurrentFor($user));
    }

    /** @return array<string, User> first user of each role */
    private function seedStaff(Facility $facility): array
    {
        $byRole = [];
        $wings = Wing::orderBy('id')->pluck('id');

        foreach (self::STAFF as $index => [$name, $role, $position, $registry]) {
            $email = $role->value.($index + 1).'@example.com';
            $user = User::create([
                'name' => $name,
                'email' => $email,
                'password' => Hash::make((string) config('app.admin.password')),
                'facility_id' => $facility->id,
                'status' => Status::Active,
                'password_must_change' => false,
            ]);
            $user->assignRole($role === UserRole::HeadNurse ? [$role->value, UserRole::Nurse->value] : $role->value);
            $byRole[$role->value] ??= $user;

            if ($position === null) {
                continue;
            }

            Employee::create([
                'facility_id' => $facility->id,
                'user_id' => $user->id,
                'name' => $name,
                'email' => $email,
                'cpf' => sprintf('%011d', $index + 1),
                'phone' => sprintf('(11) 90000-01%02d', $index + 1),
                'birth_date' => Carbon::today()->subYears(28 + $index * 3)->subDays($index * 17),
                'admission_date' => Carbon::today()->subMonths(8 + $index * 5),
                'position_id' => EmployeePosition::where('code', $position->value)->value('id'),
                'status' => Status::Active,
                'registry' => $registry,
                'wing_id' => $wings[$index % 3],
            ]);
        }

        return $byRole;
    }

    private function renameResidents(): void
    {
        $wings = Wing::orderBy('id')->pluck('id');

        foreach (Resident::orderBy('id')->get() as $index => $resident) {
            $lastName = self::LAST_NAMES[$index % count(self::LAST_NAMES)];
            $resident->update([
                'name' => self::FIRST_NAMES[$index % count(self::FIRST_NAMES)].' '.$lastName,
                'cpf' => sprintf('%011d', 1000 + $index),
                // The last three are the birthdays of the day.
                'birth_date' => $index >= 50
                    ? $resident->birth_date
                    : Carbon::today()->subYears(68 + ($index * 7) % 27)->subDays(20 + $index * 6),
                'admission_date' => Carbon::today()->subDays(12 + $index * 23),
                'room' => (string) (101 + intdiv($index, 20) * 100 + $index % 20),
                'wing_id' => $wings[$index % 3],
                'emergency_contact_name' => self::FIRST_NAMES[($index + 9) % count(self::FIRST_NAMES)].' '.$lastName,
                'emergency_contact_phone' => sprintf('(11) 90000-02%02d', $index),
            ]);
        }
    }

    /** Values the pharmacy screen knows, and a few items to restock. */
    private function adjustPharmacy(): void
    {
        $locations = StorageLocation::pluck('id', 'code');

        Medication::where('status', MedicationStatus::Discontinued->value)->forceDelete();
        foreach (Medication::orderBy('id')->get() as $index => $medication) {
            $refrigerated = str_contains((string) $medication->storage_conditions, 'Refrigerado');
            $controlled = $medication->prescription_type !== 'Receita Simples';
            $medication->update([
                'storage_conditions' => $refrigerated ? 'refrigerated' : ($controlled ? 'controlled' : 'ambient'),
                'prescription_type' => $controlled ? 'special_control' : 'standard',
                'storage_location_id' => $locations[$refrigerated ? 'fridge_01' : ($controlled ? 'safe_a02' : 'cabinet_a1')],
                'stock_quantity' => $index % 13 === 11
                    ? intdiv((int) $medication->minimum_stock_threshold, 2)
                    : $medication->stock_quantity,
            ]);
        }

        // The demo seeder opens the alerts of the items above.
        MedicationStockAlert::query()->forceDelete();
    }

    /** @param array<string, User> $staff */
    private function rewriteRecords(array $staff): void
    {
        $authors = [$staff['caregiver'], $staff['nurse'], $staff['head_nurse']];

        foreach (NursingNote::orderBy('id')->get() as $index => $note) {
            $note->update([
                'note' => self::NOTES[$index % count(self::NOTES)],
                'author_id' => $authors[$index % count($authors)]->id,
            ]);
        }

        // The nutrition demo data holds local meal times as if they were UTC.
        $offset = -(int) round(now(config('app.on_call_timezone'))->offsetMinutes);
        foreach ([MealIngestionLog::class, HydrationLog::class] as $model) {
            $model::query()->update(['recorded_at' => DB::raw("DATE_ADD(recorded_at, INTERVAL {$offset} MINUTE)")]);
            $model::where('recorded_at', '>', now())->forceDelete();
        }

        HealthRecord::query()->update([
            'category' => HealthRecordCategory::Diagnosis->value,
            'description' => 'Acompanhamento regular com o médico responsável.',
            'author_id' => $staff['nurse']->id,
        ]);

        foreach (Resident::where('status', ResidentStatus::Active->value)->orderBy('id')->get() as $index => $resident) {
            for ($day = 6; $day >= 0; $day--) {
                VitalSign::create([
                    'resident_id' => $resident->id,
                    'recorded_by' => $staff['nurse']->id,
                    'measured_at' => now()->subDays($day)->subMinutes(40 + $index),
                    'systolic_pressure' => 118 + ($index + $day) % 12,
                    'diastolic_pressure' => 74 + ($index + $day) % 8,
                    'heart_rate' => 68 + ($index + $day) % 12,
                    'temperature' => 36.2 + (($index + $day) % 5) / 10,
                    'oxygen_saturation' => 95 + ($index + $day) % 4,
                    'respiratory_rate' => 16 + ($index + $day) % 3,
                    'blood_glucose' => 92 + ($index + $day) % 15,
                ]);
            }

            foreach ([60, 30, 1] as $step => $daysAgo) {
                $weight = 58 + $index % 14 + $step * 0.4;
                $height = 156 + $index % 15;
                AnthropometricMeasurement::create([
                    'resident_id' => $resident->id,
                    'recorded_by' => $staff['nutritionist']->id,
                    'measured_at' => now()->subDays($daysAgo),
                    'weight_kg' => $weight,
                    'height_cm' => $height,
                    'bmi' => round($weight / ($height / 100) ** 2, 1),
                    'is_estimated' => false,
                ]);
            }
        }
    }

    /**
     * Replaces the random doses with the ones the system itself would generate.
     *
     * @param  array<string, User>  $staff
     */
    private function seedPrescriptions(array $staff): void
    {
        MedicationSchedule::query()->forceDelete();
        Prescription::query()->forceDelete();

        $medications = Medication::where('form', 'oral')
            ->whereIn('stock_unit', ['comprimidos', 'cápsulas'])
            ->where('stock_quantity', '>', 0)
            ->orderBy('id')
            ->limit(8)
            ->get();
        $calculator = app(PrescriptionFrequencyCalculator::class);
        $generator = app(MedicationScheduleGenerator::class);

        foreach (Resident::where('status', ResidentStatus::Active->value)->orderBy('id')->limit(16)->get() as $index => $resident) {
            foreach ([[12, '08:00'], [24, '14:00']] as $slot => [$interval, $firstDose]) {
                (new Prescription)->forceFill([
                    'resident_id' => $resident->id,
                    'medication_id' => $medications[($index * 2 + $slot) % $medications->count()]->id,
                    'author_id' => $staff['nurse']->id,
                    'prescribing_doctor' => 'Marcos Azevedo',
                    'dosage' => '1 comprimido',
                    'dose_quantity' => 1,
                    'route' => 'oral',
                    'frequency_type' => PrescriptionFrequencyType::Fixed->value,
                    'interval_hours' => $interval,
                    'first_dose_time' => $firstDose,
                    'frequency_times' => $calculator->calculate($interval, $firstDose),
                    'start_date' => Carbon::today()->subDays(20),
                    'status' => PrescriptionStatus::Active->value,
                ])->save();
            }
        }

        $today = $generator->dayOf(now());
        for ($day = 7; $day >= 0; $day--) {
            $generator->generateForDate($today->copy()->subDays($day));
        }

        $past = MedicationSchedule::where('scheduled_at', '<', now()->subHour())->orderBy('scheduled_at')->orderBy('id')->get();
        foreach ($past as $index => $schedule) {
            // One dose in every fourteen stays late, so the alerts have an example.
            $schedule->update($index % 14 === 13
                ? ['status' => MedicationScheduleStatus::Late]
                : [
                    'status' => MedicationScheduleStatus::Administered,
                    'administered_at' => $schedule->scheduled_at->copy()->addMinutes(5 + $index % 10),
                    'administered_by' => $staff['caregiver']->id,
                ]);
        }
    }

    /** @param array<string, User> $staff */
    private function seedStaffShifts(Facility $facility, array $staff): void
    {
        foreach (User::whereHas('employee')->orderBy('id')->get() as $index => $user) {
            foreach (range(1, 5) as $day) {
                $start = $index % 2 === 0 ? 7 : 13;
                foreach ([
                    [$start, $start + 3, ShiftBlockType::Work],
                    [$start + 3, $start + 4, ShiftBlockType::Break],
                    [$start + 4, $start + 8, ShiftBlockType::Work],
                ] as [$from, $to, $type]) {
                    StaffShift::create([
                        'facility_id' => $facility->id,
                        'user_id' => $user->id,
                        'day_of_week' => $day,
                        'week_index' => 0,
                        'start_time' => sprintf('%02d:00', $from),
                        'end_time' => sprintf('%02d:00', $to),
                        'block_type' => $type,
                        'is_active' => true,
                    ]);
                }
            }
        }
    }

    private function seedEmergency(Facility $facility): void
    {
        $resident = Resident::where('status', ResidentStatus::Active->value)->orderBy('id')->firstOrFail();
        $create = fn (EmergencyContactType $type, string $name, int $number, SosPriority $priority, array $extra = []) => EmergencyContact::create([
            'facility_id' => $facility->id,
            'type' => $type,
            'name' => $name,
            'phone' => sprintf('119000003%02d', $number),
            'whatsapp' => sprintf('119000003%02d', $number),
            'same_as_phone' => true,
            'sos_priority' => $priority,
            ...$extra,
        ]);

        $doctors = [
            $create(EmergencyContactType::OnCallDoctor, 'Marcos Azevedo', 1, SosPriority::Immediate, ['crm' => '000.001/SP', 'medical_specialty' => 'Geriatria']),
            $create(EmergencyContactType::OnCallDoctor, 'Juliana Prado', 2, SosPriority::Intermediate, ['crm' => '000.002/SP', 'medical_specialty' => 'Clínica médica']),
        ];
        $create(EmergencyContactType::Ambulance, 'Ambulância Vida Serena', 3, SosPriority::Immediate, ['response_time_notes' => '15 a 20 minutos']);
        $create(EmergencyContactType::Hospital, 'Hospital Boa Esperança', 4, SosPriority::Immediate, ['whatsapp' => null, 'same_as_phone' => false]);
        $create(EmergencyContactType::Family, $resident->emergency_contact_name, 5, SosPriority::Immediate, ['resident_id' => $resident->id]);

        // On-call periods are stored in the facility's local time.
        $start = Carbon::parse(OnCallShift::localTime(now()))->subDay()->setTime(7, 0);
        for ($index = 0; $index < 10; $index++) {
            OnCallShift::create([
                'facility_id' => $facility->id,
                'emergency_contact_id' => $doctors[$index % 2]->id,
                'starts_at' => $start->copy()->addHours($index * 12),
                'ends_at' => $start->copy()->addHours(($index + 1) * 12),
            ]);
        }
    }
}
