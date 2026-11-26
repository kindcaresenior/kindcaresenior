<?php

namespace Database\Seeders;

use App\Enums\AdministrationRoute;
use App\Enums\DietType;
use App\Enums\IngestionStatus;
use App\Enums\MealType;
use App\Enums\ResidentStatus;
use App\Enums\ThickeningLevel;
use App\Models\Facility;
use App\Models\HydrationLog;
use App\Models\MealIngestionLog;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\Resident;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

/**
 * Demo data for the nutrition & hydration report (TASK-312).
 *
 * The report is read-only and facility-scoped. This seeder plants a realistic
 * spread of data inside the report's default 30-day window so the screen is
 * never empty when it exists: prescriptions covering every diet type, one
 * prescribed meal per meal-type per resident, ingestion logs with a believable
 * acceptance distribution (linked to their prescribed meal so the diet/meal
 * breakdowns are populated), and hydration logs where a few residents are
 * intentionally below the 60% target so the red KPI actually fires.
 *
 * Idempotency / self-healing: run twice and only facilities that are missing
 * hydration are re-seeded; a partial run (prescriptions exist but hydration is
 * gone) resets only that facility's nutrition data first. The documented clean
 * workflow is still `php artisan migrate:fresh --seed`.
 */
class NutritionDataSeeder extends Seeder
{
    /**
     * Window of meal/hydration logs (kept inside the report's 30-day default
     * and wide enough to give the bar charts a trend).
     */
    private const DAYS = 21;

    private const RESIDENTS_PER_FACILITY = 20;

    /** Scheduled clock time for each prescribed meal. */
    private const MEAL_TIMES = [
        MealType::BREAKFAST->value => '07:30',
        MealType::MORNING_SNACK->value => '10:00',
        MealType::LUNCH->value => '12:00',
        MealType::AFTERNOON_SNACK->value => '15:30',
        MealType::DINNER->value => '18:30',
        MealType::SUPPER->value => '21:00',
    ];

    public function run(): void
    {
        foreach (Facility::all() as $facility) {
            $this->seedFacility($facility);
        }
    }

    private function seedFacility(Facility $facility): void
    {
        $windowStart = Carbon::today()->subDays(self::DAYS - 1)->startOfDay();

        $existingPrescriptions = NutritionalPrescription::where('facility_id', $facility->id)->count();

        // Already fully seeded → nothing to do.
        if (
            $existingPrescriptions > 0
            && HydrationLog::where('facility_id', $facility->id)
                ->where('recorded_at', '>=', $windowStart)
                ->exists()
        ) {
            return;
        }

        // Partial run (prescriptions but no hydration): wipe and regenerate.
        if ($existingPrescriptions > 0) {
            $this->resetFacility($facility);
        }

        $dietitian = $this->pickStaff($facility, ['admin', 'nutritionist']);
        $logger = $this->pickStaff($facility, ['admin', 'nurse', 'caregiver', 'nutritionist']);
        if ($dietitian === null || $logger === null) {
            $this->command->info("Facility {$facility->id} has no staff user, skipping nutrition seed.");

            return;
        }

        $residents = Resident::query()
            ->where('facility_id', $facility->id)
            ->where('status', ResidentStatus::Active->value)
            ->orderBy('id')
            ->limit(self::RESIDENTS_PER_FACILITY)
            ->get();

        if ($residents->isEmpty()) {
            return;
        }

        foreach ($residents as $index => $resident) {
            $lowAcceptance = $index === 3 || $index === 12;
            $lowHydration = $index === 5 || $index === 17;
            $noPrescription = $index >= self::RESIDENTS_PER_FACILITY - 2;

            if ($noPrescription) {
                // Two residents: hydration only, no prescription (shows the null
                // acceptance / hydration_target case in the table).
                $this->seedHydrationLogs($resident, $facility, $logger, 2000, $lowHydration);

                continue;
            }

            $dietType = DietType::cases()[$index % count(DietType::cases())];
            $thickening = $dietType === DietType::Enteral
                ? ThickeningLevel::None
                : ($dietType === DietType::Liquid ? ThickeningLevel::Level1 : ThickeningLevel::None);
            $route = $dietType === DietType::Enteral
                ? AdministrationRoute::EnteralTube
                : AdministrationRoute::Oral;
            $hydrationTarget = mt_rand(1500, 2500);

            $prescription = NutritionalPrescription::create([
                'facility_id' => $facility->id,
                'resident_id' => $resident->id,
                'dietitian_id' => $dietitian->id,
                'diet_type' => $dietType->value,
                'route' => $route->value,
                'thickening_level' => $thickening->value,
                'caloric_target_kcal' => mt_rand(1600, 2200),
                'hydration_target_ml' => $hydrationTarget,
                'valid_from' => Carbon::today()->subDays(30)->startOfDay(),
                'valid_until' => null,
                'is_active' => true,
            ]);

            $mealsByType = $this->seedPrescribedMeals($prescription);
            $this->seedMealLogs($resident, $facility, $logger, $lowAcceptance, $mealsByType);
            $this->seedHydrationLogs($resident, $facility, $logger, $hydrationTarget, $lowHydration);
        }
    }

    /** @return array<string, int> meal_type => prescribed_meal.id */
    private function seedPrescribedMeals(NutritionalPrescription $prescription): array
    {
        $byType = [];

        foreach (self::MEAL_TIMES as $mealType => $time) {
            $meal = PrescribedMeal::create([
                'nutritional_prescription_id' => $prescription->id,
                'meal_type' => $mealType,
                'scheduled_time' => $time,
                'caregiver_instructions' => null,
            ]);
            $byType[$mealType] = $meal->id;
        }

        return $byType;
    }

    /**
     * Ingestion logs for the last DAYS, linked to the prescribed meal.
     * Today's meals that haven't happened yet are skipped so the report stays
     * realistic (no "future" acceptance).
     */
    private function seedMealLogs(
        Resident $resident,
        Facility $facility,
        User $logger,
        bool $lowAcceptance,
        array $mealsByType,
    ): void {
        $today = Carbon::today();

        for ($offset = 0; $offset <= self::DAYS - 1; $offset++) {
            $day = Carbon::today()->subDays($offset);
            $isToday = $day->isSameDay($today);

            foreach (self::MEAL_TIMES as $mealType => $time) {
                $at = $this->momentFor($day, $time);
                if ($isToday && $at->isFuture()) {
                    continue;
                }

                MealIngestionLog::create([
                    'facility_id' => $facility->id,
                    'resident_id' => $resident->id,
                    'prescribed_meal_id' => $mealsByType[$mealType] ?? null,
                    'logged_by_user_id' => $logger->id,
                    'ingestion_status' => $this->pickStatus($lowAcceptance)->value,
                    'has_incident' => $lowAcceptance && mt_rand(0, 100) < 10,
                    'incident_type' => null,
                    'recorded_at' => $at,
                ]);
            }
        }
    }

    /**
     * Hydration logs whose daily total sits around `$target * ratio` — most
     * residents above 60% compliance, the flagged ones below. Amounts split into
     * 150–300 ml drinks, always positive.
     */
    private function seedHydrationLogs(
        Resident $resident,
        Facility $facility,
        User $logger,
        int $targetMl,
        bool $lowCompliance,
    ): void {
        for ($offset = 0; $offset <= self::DAYS - 1; $offset++) {
            $day = Carbon::today()->subDays($offset);

            $ratio = $lowCompliance
                ? (mt_rand(40, 55) / 100)
                : (mt_rand(78, 112) / 100);
            $dailyTarget = (int) max(1, round($targetMl * $ratio));
            $rounded = (int) round($dailyTarget / 50) * 50;

            $count = mt_rand(4, 6);
            $remaining = $rounded;

            for ($i = 1; $i <= $count; $i++) {
                if ($i === $count) {
                    $amount = max(50, $remaining);
                } else {
                    $share = (int) max(150, min(300, (int) round($remaining / ($count - $i + 1))));
                    $amount = max(50, (int) round($share / 50) * 50);
                }

                $remaining -= $amount;

                $hour = match ($i) {
                    1 => 8,
                    2 => 10,
                    3 => 12,
                    4 => 15,
                    default => 18,
                };

                HydrationLog::create([
                    'facility_id' => $facility->id,
                    'resident_id' => $resident->id,
                    'logged_by_user_id' => $logger->id,
                    'amount_ml' => $amount,
                    'recorded_at' => $day->copy()->setTime($hour, mt_rand(0, 59), 0),
                ]);
            }
        }
    }

    private function momentFor(Carbon $day, string $time): Carbon
    {
        $at = $day->copy()->setTimeFromTimeString($time);
        $at->setSeconds(0);
        if ($at->second === 0 && mt_rand(0, 1)) {
            $at->addMinutes(mt_rand(0, 5));
        }

        return $at;
    }

    /**
     * Ingestion status weighted for a believable distribution. Low-acceptance
     * residents skew toward refusals/minimal.
     *
     * @param  array<int, array{0: IngestionStatus, 1: int}>  $weights
     */
    private function pickWeightedStatus(array $weights): IngestionStatus
    {
        $roll = mt_rand(1, (int) array_sum(array_column($weights, 1)));

        foreach ($weights as [$status, $weight]) {
            $roll -= $weight;
            if ($roll <= 0) {
                return $status;
            }
        }

        return $weights[0][0];
    }

    private function pickStatus(bool $lowAcceptance): IngestionStatus
    {
        $normal = [
            [IngestionStatus::FULL_100, 55],
            [IngestionStatus::PARTIAL_75, 25],
            [IngestionStatus::HALF_50, 10],
            [IngestionStatus::MINIMAL_25, 6],
            [IngestionStatus::REFUSED, 4],
        ];
        $low = [
            [IngestionStatus::FULL_100, 25],
            [IngestionStatus::PARTIAL_75, 30],
            [IngestionStatus::HALF_50, 15],
            [IngestionStatus::MINIMAL_25, 15],
            [IngestionStatus::REFUSED, 15],
        ];

        return $this->pickWeightedStatus($lowAcceptance ? $low : $normal);
    }

    private function pickStaff(Facility $facility, array $roles): ?User
    {
        return User::where('facility_id', $facility->id)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', $roles))
            ->inRandomOrder()
            ->first();
    }

    /** Reset only this facility's demo nutrition data so a partial run can regenerate. */
    private function resetFacility(Facility $facility): void
    {
        HydrationLog::where('facility_id', $facility->id)->forceDelete();
        MealIngestionLog::where('facility_id', $facility->id)->forceDelete();

        // Deleting prescriptions hard-deletes them; the prescribed_meals foreign
        // key is registered `cascadeOnDelete()` at the database level, so its
        // rows are removed by the database as well.
        NutritionalPrescription::where('facility_id', $facility->id)->forceDelete();
    }
}
