<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Policies\AuditLogPolicy;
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

        // Read-only dashboard feed. Never dispatch RecordAccessed here, otherwise
        // reading the audit log would recursively write to the audit log.
        $logs = AuditLog::query()
            ->with(['user:id,name'])
            ->with(['resident:id,name'])
            ->where(function ($query) use ($user) {
                $query->whereHas('user', fn ($q) => $q->where('facility_id', $user->facility_id))
                    ->orWhereHas('resident', fn ($q) => $q->where('facility_id', $user->facility_id));
            })
            ->latest('created_at')
            ->limit(10)
            ->get();

        return AuditLogResource::collection($logs)->response();
    }
}
