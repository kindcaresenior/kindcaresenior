<?php

namespace App\Services;

use App\Enums\MealType;
use App\Enums\ResidentStatus;
use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class KitchenProductionService
{
    public function getProductionSummary(int $facilityId, ?MealType $mealType = null): array
    {
        $prescriptions = $this->activePrescriptions($facilityId)
            ->with($this->mealRelations($mealType))
            ->get();

        $totalMeals = 0;
        $byDietType = [];
        $byThickeningLevel = [];
        $byRoute = [];
        $groups = [];

        foreach ($prescriptions as $prescription) {
            $mealsCount = $prescription->prescribedMeals->count();

            if ($mealsCount === 0) {
                continue;
            }

            $totalMeals += $mealsCount;

            $dietType = $prescription->diet_type?->value;
            $thickeningLevel = $prescription->thickening_level?->value;
            $route = $prescription->route?->value;

            $byDietType[$dietType] = ($byDietType[$dietType] ?? 0) + $mealsCount;
            $byThickeningLevel[$thickeningLevel] = ($byThickeningLevel[$thickeningLevel] ?? 0) + $mealsCount;
            $byRoute[$route] = ($byRoute[$route] ?? 0) + $mealsCount;

            $key = $dietType.'|'.$thickeningLevel.'|'.$route;

            if (! isset($groups[$key])) {
                $groups[$key] = [
                    'diet_type' => $dietType,
                    'thickening_level' => $thickeningLevel,
                    'route' => $route,
                    'meals_count' => 0,
                ];
            }

            $groups[$key]['meals_count'] += $mealsCount;
        }

        return [
            'meal_type' => $mealType?->value,
            'total_meals' => $totalMeals,
            'by_diet_type' => $byDietType,
            'by_thickening_level' => $byThickeningLevel,
            'by_route' => $byRoute,
            'groups' => array_values($groups),
        ];
    }

    public function getExceptionsList(int $facilityId, ?MealType $mealType = null): Collection
    {
        $prescriptions = $this->activePrescriptions($facilityId)
            ->whereHas('resident', fn (Builder $query) => $query->where('status', ResidentStatus::Active->value))
            ->with(array_merge(
                ['resident:id,name,room,status'],
                $this->mealRelations($mealType)
            ))
            ->get();

        return $prescriptions
            ->map(fn (NutritionalPrescription $prescription) => $this->buildExceptionEntry($prescription))
            ->filter()
            ->values();
    }

    public function getTrayLabelsData(int $facilityId, ?MealType $mealType = null): Collection
    {
        $prescriptions = $this->activePrescriptions($facilityId)
            ->whereHas('resident', fn (Builder $query) => $query->where('status', ResidentStatus::Active->value))
            ->with(array_merge(
                ['resident:id,name,room,status', 'resident.allergies'],
                $this->mealRelations($mealType)
            ))
            ->get();

        return $prescriptions
            ->flatMap(function (NutritionalPrescription $prescription) {
                $resident = $prescription->resident;

                return $prescription->prescribedMeals->map(fn (PrescribedMeal $meal) => [
                    'room' => $resident->room,
                    'resident_name' => $resident->name,
                    'meal_type' => $meal->meal_type?->value,
                    'diet_type' => $prescription->diet_type?->value,
                    'thickening_level' => $prescription->thickening_level?->value,
                    'route' => $prescription->route?->value,
                    'substitutions' => $meal->items
                        ->filter(fn ($item) => $item->is_substitution)
                        ->pluck('item_description')
                        ->values()
                        ->all(),
                    'allergies' => $resident->allergies->pluck('name')->values()->all(),
                ]);
            })
            ->values();
    }

    private function activePrescriptions(int $facilityId): Builder
    {
        return NutritionalPrescription::query()
            ->where('facility_id', $facilityId)
            ->where('is_active', true);
    }

    private function mealRelations(?MealType $mealType): array
    {
        return [
            'prescribedMeals' => function ($query) use ($mealType) {
                if ($mealType !== null) {
                    $query->where('meal_type', $mealType->value);
                }

                $query->with('items');
            },
        ];
    }

    private function buildExceptionEntry(NutritionalPrescription $prescription): ?array
    {
        $exceptions = [];

        foreach ($prescription->prescribedMeals as $meal) {
            if (filled($meal->caregiver_instructions)) {
                $exceptions[] = [
                    'meal_type' => $meal->meal_type?->value,
                    'item_description' => null,
                    'is_substitution' => false,
                    'preparation_notes' => null,
                    'caregiver_instructions' => $meal->caregiver_instructions,
                ];
            }

            foreach ($meal->items as $item) {
                if ($item->is_substitution || filled($item->preparation_notes)) {
                    $exceptions[] = [
                        'meal_type' => $meal->meal_type?->value,
                        'item_description' => $item->item_description,
                        'is_substitution' => $item->is_substitution,
                        'preparation_notes' => $item->preparation_notes,
                        'caregiver_instructions' => $meal->caregiver_instructions,
                    ];
                }
            }
        }

        if ($exceptions === []) {
            return null;
        }

        $resident = $prescription->resident;

        return [
            'resident_id' => $prescription->resident_id,
            'resident_name' => $resident->name,
            'room' => $resident->room,
            'diet_type' => $prescription->diet_type?->value,
            'thickening_level' => $prescription->thickening_level?->value,
            'route' => $prescription->route?->value,
            'exceptions' => $exceptions,
        ];
    }
}
