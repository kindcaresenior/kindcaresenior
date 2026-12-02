<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOwnPasswordRequest;
use App\Services\UserService;
use Illuminate\Http\JsonResponse;

class OwnPasswordController extends Controller
{
    public function __construct(private readonly UserService $users) {}

    public function update(UpdateOwnPasswordRequest $request): JsonResponse
    {
        $this->users->changeOwnPassword(
            $request->user(),
            $request->validated('current_password'),
            $request->validated('password'),
        );

        return response()->json(['message' => 'Password updated.']);
    }
}
