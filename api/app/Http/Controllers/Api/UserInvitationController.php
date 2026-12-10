<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AcceptInvitationRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\UserInvitationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserInvitationController extends Controller
{
    public function __construct(private readonly UserInvitationService $invitations) {}

    public function store(Request $request, User $user): UserResource
    {
        $this->authorize('manageInvitation', $user);

        return UserResource::make(
            $this->invitations->resend($request->user(), $user)->load(['roles', 'latestInvitation'])
        );
    }

    public function destroy(User $user): UserResource
    {
        $this->authorize('manageInvitation', $user);

        return UserResource::make($this->invitations->revoke($user)->load(['roles', 'latestInvitation']));
    }

    public function accept(AcceptInvitationRequest $request): JsonResponse
    {
        $this->invitations->accept($request->validated('token'), $request->validated('password'));

        return response()->json(['message' => 'Password created successfully.']);
    }
}
