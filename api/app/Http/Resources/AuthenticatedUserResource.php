<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class AuthenticatedUserResource extends UserResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'pending_actions' => $this->password_must_change ? ['password_change'] : [],
        ];
    }
}
