<?php

namespace App\Http\Resources;

use App\Enums\Status;
use App\Services\AvatarService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'facility_id' => $this->facility_id,
            'status' => $this->status?->value,
            'photo_url' => app(AvatarService::class)->url($this->photo_url),
            'roles' => $this->orderedRoleNames(),
            // E-mail invitation while the account awaits its first password
            // (TASK-781c); null once the person has one or without invitation.
            'invitation' => $this->whenLoaded('latestInvitation', fn () => $this->invitationSummary()),
            'can_send_invitation' => $this->when(
                $this->relationLoaded('latestInvitation'),
                fn () => $this->status === Status::Active && $this->password_changed_at === null,
            ),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    private function invitationSummary(): ?array
    {
        $invitation = $this->latestInvitation;

        if ($invitation === null || $this->password_changed_at !== null || $invitation->accepted_at !== null) {
            return null;
        }

        return [
            'status' => $invitation->status(),
            'expires_at' => $invitation->expires_at->toIso8601String(),
            'sent_at' => $invitation->sent_at?->toIso8601String(),
        ];
    }
}
