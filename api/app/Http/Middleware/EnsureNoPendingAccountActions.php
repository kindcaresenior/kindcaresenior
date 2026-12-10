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

        if (! $user) {
            return $next($request);
        }

        $routeName = $request->route()?->getName();

        // A pending password change expires the temporary password: the session
        // must sign in again (TASK-781a).
        if ($user->password_must_change && $user->temporaryPasswordExpired()) {
            DB::transaction(function () use ($user) {
                $locked = User::query()->lockForUpdate()->find($user->id);
                if ($locked?->temporaryPasswordExpired()) {
                    $locked->tokens()->delete();
                }
            });

            throw new TemporaryPasswordExpired(403);
        }

        // Password first (D10): while the password is pending, only the
        // password flow is reachable.
        if ($user->password_must_change && ! in_array($routeName, ['me', 'logout', 'me.password.update'], true)) {
            return response()->json([
                'message' => 'Password change required.',
                'code' => 'password_change_required',
            ], 403);
        }

        // Then the Terms: with the password settled, only the Terms flow opens
        // up besides the password/session endpoints (TASK-781b).
        if (! in_array($routeName, ['me', 'logout', 'me.password.update', 'terms.accept'], true) && ! $user->hasAcceptedTerms()) {
            return response()->json([
                'message' => 'Terms acceptance required.',
                'code' => 'terms_acceptance_required',
            ], 403);
        }

        return $next($request);
    }
}
