<?php

namespace App\Services;

use App\Enums\ResidentStatus;
use App\Models\Facility;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use Carbon\Carbon;

/**
 * Daily nursing evolution panel: which active residents of the user's facility
 * already have a nursing note recorded today (system time zone). Runs a constant
 * number of queries regardless of the number of residents.
 */
class NursingNoteDailyOverviewService
{
    public function __construct(private readonly SystemSettingsService $settings) {}

    /**
     * @return array{items: array<int, array<string, mixed>>, meta: array{date: string, next_day_at: string, facility_name: string|null, total: int, completed: int, pending: int}}
     */
    public function forUser(User $user): array
    {
        $start = Carbon::now($this->settings->timezone())->startOfDay();
        $end = $start->copy()->addDay()->startOfDay();

        $residents = Resident::query()
            ->where('facility_id', $user->facility_id)
            ->where('status', ResidentStatus::Active->value)
            ->with('wing:id,name')
            ->orderBy('name')
            ->orderBy('id')
            ->get();

        $notes = NursingNote::query()
            ->whereIn('resident_id', $residents->pluck('id'))
            ->where('recorded_at', '>=', $start->copy()->utc())
            ->where('recorded_at', '<', $end->copy()->utc())
            ->select(['id', 'resident_id', 'author_id', 'recorded_at'])
            ->with('author:id,name')
            ->orderByDesc('recorded_at')
            ->orderByDesc('id')
            ->get()
            ->groupBy('resident_id');

        $items = $residents->map(function (Resident $resident) use ($notes) {
            $group = $notes->get($resident->id);
            $latest = $group?->first();

            return [
                'resident' => $resident,
                'status' => $latest ? 'completed' : 'pending',
                'notes_today' => $group?->count() ?? 0,
                'last_recorded_at' => $latest?->recorded_at,
                'last_author' => $latest?->author,
            ];
        });

        // Pending first; the sort is stable, so the database name order is kept inside each group.
        $items = $items->sortBy(fn (array $item) => $item['status'] === 'pending' ? 0 : 1)->values();

        $completed = $items->where('status', 'completed')->count();

        return [
            'items' => $items->all(),
            'meta' => [
                'date' => $start->toDateString(),
                'next_day_at' => $end->copy()->utc()->toIso8601String(),
                'facility_name' => Facility::query()->whereKey($user->facility_id)->value('name'),
                'total' => $items->count(),
                'completed' => $completed,
                'pending' => $items->count() - $completed,
            ],
        ];
    }
}
