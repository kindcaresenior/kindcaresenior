<?php

namespace App\Http\Controllers\Auth;

use App\Enums\Status;
use App\Exceptions\TemporaryPasswordExpired;
use App\Http\Controllers\Controller;
use App\Http\Requests\LoginCodeRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\AuthenticatedUserResource;
use App\Models\User;
use App\Services\LoginCodeService;
use App\Services\SessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class LoginController extends Controller
{
    public function __construct(
        private readonly SessionService $sessions,
        private readonly LoginCodeService $loginCodes,
    ) {}

    public function store(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        if (config('auth.login_code_enabled')) {
            $result = $this->loginCodes->login($credentials, $request->userAgent());

            return match (true) {
                $result === null => $this->refused(),
                isset($result['challenge']) => response()->json(['message' => 'Login code required.'] + $result, 202),
                default => $this->loggedIn($result['user'], $result['token']),
            };
        }

        if (! Auth::once($credentials)) {
            return $this->refused();
        }

        $checked = Auth::user();

        return DB::transaction(function () use ($checked, $request) {
            $user = User::query()->lockForUpdate()->find($checked->id);
            if ($user?->status !== Status::Active
                || $user->password !== $checked->password
                || $user->email_version !== $checked->email_version) {
                return $this->refused();
            }

            if ($user->temporaryPasswordExpired()) {
                throw new TemporaryPasswordExpired;
            }

            return $this->loggedIn($user, $this->sessions->start($user, $request->userAgent()));
        });
    }

    public function completeWithCode(LoginCodeRequest $request): JsonResponse
    {
        $login = $this->loginCodes->complete(
            $request->validated('challenge'),
            $request->validated('code'),
            $request->userAgent(),
        );

        return $this->loggedIn($login['user'], $login['token']);
    }

    public function cancelCode(LoginCodeRequest $request): Response
    {
        $this->loginCodes->cancel($request->validated('challenge'));

        return response()->noContent();
    }

    public function resendCode(LoginCodeRequest $request): JsonResponse
    {
        return response()->json($this->loginCodes->resend($request->validated('challenge')));
    }

    public function destroy(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logout successful.',
        ]);
    }

    public function me(Request $request): AuthenticatedUserResource
    {
        return AuthenticatedUserResource::make($request->user()->load('roles'));
    }

    private function refused(): JsonResponse
    {
        return response()->json(['message' => 'The provided credentials are incorrect.'], 422);
    }

    private function loggedIn(User $user, string $token): JsonResponse
    {
        return response()->json([
            'message' => 'Login successful.',
            'token' => $token,
            'user' => new AuthenticatedUserResource($user->load('roles')),
        ]);
    }
}
