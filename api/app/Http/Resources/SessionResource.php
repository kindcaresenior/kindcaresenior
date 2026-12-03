<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Never expose the token or its hash here.
 */
class SessionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_agent' => $this->user_agent,
            'is_current' => $this->id === $request->user()->currentAccessToken()->getKey(),
            'created_at' => $this->created_at->toIso8601String(),
            'last_used_at' => ($this->last_used_at ?? $this->created_at)->toIso8601String(),
        ];
    }
}
