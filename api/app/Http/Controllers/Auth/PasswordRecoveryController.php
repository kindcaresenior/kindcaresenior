<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Services\PasswordRecoveryService;
use Illuminate\Http\JsonResponse;

class PasswordRecoveryController extends Controller
{
    public function __construct(private readonly PasswordRecoveryService $passwords) {}

    public function sendLink(ForgotPasswordRequest $request): JsonResponse
    {
        $this->passwords->sendLink($request->validated('email'));

        return response()->json(['message' => 'If the account is eligible, a password reset link will be sent.']);
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $this->passwords->reset(
            $request->validated('email'),
            $request->validated('token'),
            $request->validated('password'),
        );

        return response()->json(['message' => 'Password reset successfully.']);
    }
}
