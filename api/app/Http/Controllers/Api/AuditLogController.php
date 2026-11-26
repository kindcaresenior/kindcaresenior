<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AuditLogHistoryRequest;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Models\User;
use App\Policies\AuditLogPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! app(AuditLogPolicy::class)->viewAny($user)) {
            abort(403);
        }

        // The dashboard feed shows what people did. Reads ("view") are access
        // noise and system events (no user, e.g. the overdue sweep) are
        // automatic; both stay available in the full history.
        $logs = $this->facilityScopedQuery($user)
            ->where('action', '!=', 'view')
            ->whereNotNull('user_id')
            ->latest('created_at')
            ->limit(10)
            ->get();

        return AuditLogResource::collection($logs)->response();
    }

    public function history(AuditLogHistoryRequest $request): JsonResponse
    {
        $user = $request->user();

        if (! app(AuditLogPolicy::class)->viewAny($user)) {
            abort(403);
        }

        $query = $this->facilityScopedQuery($user);

        // Without an explicit action, reads ("view") are left out; ask for
        // action=view to audit who accessed what.
        if ($request->filled('action')) {
            $query->where('action', $request->input('action'));
        } else {
            $query->where('action', '!=', 'view');
        }

        if ($request->filled('model_type')) {
            $modelTypes = $request->input('model_type');
            $query->whereIn('model_type', is_array($modelTypes) ? $modelTypes : [$modelTypes]);
        }

        $logs = $query
            ->orderBy('created_at', 'desc')
            ->paginate($request->integer('per_page', 10), ['*'], 'page', $request->integer('page', 1));

        return AuditLogResource::collection($logs)->response();
    }

    private function facilityScopedQuery(User $user): Builder
    {
        /*
         * Never dispatch audit events (RecordAccessed/RecordModified) from
         * here: reading the audit log would recursively write to it.
         */
        return AuditLog::query()
            ->with(['user:id,name', 'user.roles:id', 'resident:id,name'])
            ->where(function (Builder $q) use ($user) {
                $q->whereHas('user', fn ($qq) => $qq->where('facility_id', $user->facility_id))
                    ->orWhereHas('resident', fn ($qq) => $qq->where('facility_id', $user->facility_id));
            });
    }
}
