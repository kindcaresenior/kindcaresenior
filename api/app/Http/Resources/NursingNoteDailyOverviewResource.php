<?php

namespace App\Http\Resources;

use App\Services\AvatarService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Wraps one row built by NursingNoteDailyOverviewService.
 */
class NursingNoteDailyOverviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $resident = $this['resident'];
        $author = $this['last_author'];

        return [
            'resident' => [
                'id' => $resident->id,
                'name' => $resident->name,
                'birth_date' => $resident->birth_date?->toISO8601String(),
                'room' => $resident->room,
                'wing' => $resident->wing ? ['id' => $resident->wing->id, 'name' => $resident->wing->name] : null,
                'care_status' => $resident->care_status?->value,
                'photo_url' => app(AvatarService::class)->url($resident->photo_url),
            ],
            'status' => $this['status'],
            'notes_today' => $this['notes_today'],
            'last_recorded_at' => $this['last_recorded_at']?->toISO8601String(),
            'last_author' => $author ? ['id' => $author->id, 'name' => $author->name] : null,
        ];
    }
}
