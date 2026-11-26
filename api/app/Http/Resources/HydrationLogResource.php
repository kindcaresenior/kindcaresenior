<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class HydrationLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'resident_id' => $this->resident_id,
            'logged_by_user_id' => $this->logged_by_user_id,
            'amount_ml' => $this->amount_ml,
            'recorded_at' => $this->recorded_at?->toISOString(),
        ];
    }
}
