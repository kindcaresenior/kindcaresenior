<?php

namespace App\Http\Resources;

use App\Services\UserInvitationService;
use Illuminate\Http\Request;

class AuthenticatedUserResource extends UserResource
{
    public function toArray(Request $request): array
    {
        $pending = [
            ...($this->password_must_change ? ['password_change'] : []),
            // The password comes first: the first-access screen walks
            // password -> Terms (TASK-781b).
            ...($this->hasAcceptedTerms() ? [] : ['terms_acceptance']),
        ];

        return parent::toArray($request) + [
            'pending_actions' => $pending,
            // Installation features the screens depend on.
            'features' => [
                'invitations' => UserInvitationService::enabled(),
            ],
        ];
    }
}
