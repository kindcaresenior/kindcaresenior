<?php

namespace App\Http\Middleware;

use App\Exceptions\TemporaryPasswordExpired;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class EnsureNoPendingAccountActions
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user?->password_must_change) {
            return $next($request);
        }

        if ($user->temporaryPasswordExpired()) {
            DB::transaction(function () use ($user) {
                $locked = User::query()->lockForUpdate()->find($user->id);
                if ($locked?->temporaryPasswordExpired()) {
                    $locked->tokens()->delete();
                }
            });

            throw new TemporaryPasswordExpired(403);
        }

        // Allowed routes even with pending actions
        $allowedRoutes = [
            'me',
            'logout',
            'me.password.update', // PUT /me/password
        ];

        $routeName = $request->route()?->getName();

        if (in_array($routeName, $allowedRoutes, true)) {
            return $next($request);
        }

        return response()->json([
            'message' => 'Password change required.',
            'code' => 'password_change_required',
        ], 403);
    }
}
